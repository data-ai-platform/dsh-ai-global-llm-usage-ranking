/** Domery OpenAPI 客户端：单 endpoint POST + action/params，fetch 可注入便于测试。 */
import {
  classifyMessage,
  sslFromReason,
  type ApiErrorKind,
} from "./fragment.ts";

export interface DomeryClientConfig {
  apiUrl: string;
  token: string;
  timeoutMs: number;
}

export type DomeryResult = {
  code?: number;
  message?: string;
  data?: unknown;
  [key: string]: unknown;
};

export class DomeryApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly httpStatus?: number;
  readonly traceId?: string;

  constructor(
    kind: ApiErrorKind,
    message: string,
    httpStatus?: number,
    traceId?: string,
  ) {
    super(message);
    this.name = "DomeryApiError";
    this.kind = kind;
    this.httpStatus = httpStatus;
    this.traceId = traceId;
  }
}

export interface NewConversationParams {
  model_id: string;
  thinking_enabled: boolean;
  use_search?: 1;
  content: string;
  conversation_id?: string;
  repo_info?: { type: "table_repo"; values: string[] }[];
}

export interface DomeryApi {
  newConversation(params: NewConversationParams): Promise<DomeryResult>;
  listMessages(
    conversationId: string,
    onlySummary?: boolean,
  ): Promise<DomeryResult>;
  workspaceFiles(conversationId: string): Promise<DomeryResult>;
}

export function makeDomeryApi(
  config: DomeryClientConfig,
  fetchImpl: typeof fetch = fetch,
  outerSignal?: AbortSignal,
  onRejected?: () => void,
  renew?: (old: string) => Promise<string>,
): DomeryApi {
  async function post(
    url: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<DomeryResult> {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(new Error("request timeout")),
      timeoutMs,
    );
    const onOuterAbort = () => controller.abort(outerSignal?.reason);
    if (outerSignal?.aborted) controller.abort(outerSignal.reason);
    else outerSignal?.addEventListener("abort", onOuterAbort, { once: true });

    try {
      const response = await fetchImpl(url, {
        ...init,
        redirect: "error",
        signal: controller.signal,
      });

      let body = "";
      try {
        body =
          typeof response.text === "function"
            ? await response.text()
            : JSON.stringify(await response.json());
      } catch {
        body = "";
      }

      if (!response.ok) {
        const detail = `HTTP ${response.status}`;
        const kind: ApiErrorKind =
          response.status === 401
            ? "auth"
            : response.status === 403
              ? "permission"
              : response.status >= 500 || response.status === 429
                ? "network"
                : classifyMessage(body);
        throw new DomeryApiError(kind, detail, response.status);
      }

      let result: DomeryResult;
      try {
        result = JSON.parse(body) as DomeryResult;
      } catch {
        throw new DomeryApiError("business", "Invalid Domery response");
      }
      const code = result.code;
      const traceId =
        typeof result.traceId === "string" ? result.traceId : undefined;
      if (typeof code === "number" && code !== 0) {
        const message = String(result.message ?? result.msg ?? "");
        throw new DomeryApiError(
          code === 401 || code === 131202
            ? "auth"
            : code === 403
              ? "permission"
              : classifyMessage(message),
          `Domery error ${code}`,
          undefined,
          traceId,
        );
      }
      return result;
    } catch (error) {
      if (error instanceof DomeryApiError) {
        if (error.kind === "auth") onRejected?.();
        throw error;
      }
      const reason =
        error instanceof Error
          ? `${error.name}: ${error.message}`
          : String(error);
      if (sslFromReason(reason)) throw new DomeryApiError("ssl", reason);
      if (controller.signal.aborted && !outerSignal?.aborted)
        throw new DomeryApiError("timeout", reason);
      throw new DomeryApiError("network", reason);
    } finally {
      clearTimeout(timeout);
      outerSignal?.removeEventListener("abort", onOuterAbort);
    }
  }

  let access = config.token;
  async function request(
    action: string,
    params: Record<string, unknown>,
  ): Promise<DomeryResult> {
    const old = access;
    const run = () =>
      post(
        config.apiUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${access}`,
          },
          body: JSON.stringify({ action, params }),
        },
        config.timeoutMs,
      );
    try {
      return await run();
    } catch (e) {
      if (
        !renew ||
        !(e instanceof DomeryApiError) ||
        e.kind !== "auth" ||
        outerSignal?.aborted ||
        !(e.httpStatus === 401 || /^Domery error (401|131202)$/.test(e.message))
      )
        throw e;
      const next = access !== old ? access : await renew(old);
      if (!next || next === old) throw e;
      access = next;
      return run();
    }
  }

  return {
    newConversation: (params) =>
      request("new", params as unknown as Record<string, unknown>),
    listMessages: (conversationId, onlySummary = true) =>
      request("list", {
        conversation_id: conversationId,
        only_summary: onlySummary,
      }),
    workspaceFiles: (conversationId) =>
      request("workspace_files", {
        conversation_id: conversationId,
      }),
  };
}
