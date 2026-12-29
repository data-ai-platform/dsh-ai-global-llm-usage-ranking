import { restoreNews } from "./report-read.ts";

import { tracker } from "./progress.ts";
import { credential } from "./session.ts";
import type { continuations } from "./resume.ts";
import { fetchDashboard } from "./dashboard.ts";
import { loadChart } from "./source.ts";
import { recoverTrend } from "./progress.ts";
import { language } from "./language.ts";
import { summarize } from "./summary.ts";

import { DomeryApiError, makeDomeryApi } from "./api.ts";
import { base, settings } from "./config.ts";
import { start, inspect, valid } from "./usage.ts";
import type { account } from "./account.ts";
export function client(signal?: AbortSignal) {
  return credential(settings).then((raw) => {
    const token = raw.trim();
    if (!token) throw new DomeryApiError("auth", "Missing credentials");
    return makeDomeryApi(
      {
        apiUrl: base + "/external/abi_shakespeare/openapi/open/skills",
        timeoutMs: 30000,
        token,
      },
      fetch,
      signal,
      undefined,
      (old) => credential(settings, old),
    );
  });
}
export function failure(e: unknown) {
  if (e instanceof DomeryApiError) {
    if (e.kind === "permission") return "permission";
    if (e.kind === "auth") return "login";
  }
  return "error";
}
export async function launch(
  q: string,
  id?: string,
  signal?: AbortSignal,
  lang?: "zh" | "en",
  search?: boolean,
) {
  return start(await client(signal), q, id, lang, search);
}
export async function status(id: string, mid: string, signal?: AbortSignal) {
  const result = await inspect(await client(signal), id, mid);
  if (result.state !== "ready" || !result.content) return result;
  try {
    const summary = summarize(result.content);
    const charts = await Promise.all(
      summary.charts.map((c) => loadChart(c, signal)),
    );
    return { state: "ready", summary: { ...summary, charts } };
  } catch {
    return {
      state: "ready",
      summary: { title: "", dates: "", lead: "", grid: [], charts: [] },
    };
  }
}
function json(value: unknown, code = 200) {
  return Response.json(value, {
    status: code,
    headers: { "cache-control": "no-store" },
  });
}
export function handlers(
  auth: ReturnType<typeof account>,
  active = new Map<string, () => unknown>(),
  pending?: ReturnType<typeof continuations>,
  gate?: ReturnType<typeof import("./gate.ts").confirmations>,
  manage?: (data: unknown) => Promise<unknown>,
) {
  // Reuse the regular per-analysis file tracker. A read-only status check
  // cannot start a task. Scope previews to the exact receipt and message.
  const previews = new Map<string, ReturnType<typeof tracker>>();
  return async (request: Request) => {
    if (
      request.method !== "POST" ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return json({}, 415);
    try {
      const input = await request.json();
      if (input?.action === "maintenance" && manage)
        return json(await manage(input));
      const { action, id, mid, locale, callId, ticket, reconnect } = input;
      if (action === "confirm" && typeof ticket === "string")
        return json({ accepted: gate?.confirm(ticket) === true });
      if (action === "progress" && typeof callId === "string")
        return json(active.get(callId)?.() ?? {});
      if (action === "login") {
        if (reconnect !== true && (await auth.status()).signedIn)
          return json({ signedIn: true });
        return json(await auth.login(language(locale)));
      }
      if (action === "account") {
        const current = await auth.status();
        return json(current);
      }
      if (pending && (action === "resume" || action === "receipt"))
        return json(await pending.resolve(ticket, action === "resume"));

      if (!valid(id) || !valid(mid)) return json({}, 400);
      if (action === "restoreTrend")
        return json(
          await recoverTrend(await client(request.signal), id, request.signal),
        );
      if (action === "dashboard") {
        const signal = AbortSignal.any([
          request.signal,
          AbortSignal.timeout(14000),
        ]);
        return json(
          await fetchDashboard(await client(signal), id, mid, signal),
        );
      }
      if (action === "status") {
        const result = await status(id, mid, request.signal);
        if (!pending || !ticket) return json(result);
        if (result.state === "ready") {
          const receipt = await pending.resolve(ticket, false);
          if (
            !("id" in receipt) ||
            receipt.id !== id ||
            receipt.mid !== mid ||
            !receipt.prefix
          )
            return json(result);
          const final =
            previews.get(ticket) ?? tracker(id, receipt.prefix, true);
          await final.tick(client, request.signal, true);
          previews.delete(ticket);
          return json({
            ...result,
            ...(receipt.search === false
              ? {}
              : await restoreNews(
                  client,
                  id,
                  mid,
                  request.signal,
                  final.snapshot().preview,
                  receipt.search,
                )),
            preview: final.snapshot().preview,
            finishedAt:
              receipt.finishedAt ?? (await pending.finish(ticket, id, mid)),
          });
        }
        if (result.state !== "pending") {
          if (result.state !== "unresolved") previews.delete(ticket);
          return json(result);
        }
        const receipt = await pending.resolve(ticket, false);
        if (
          !("id" in receipt) ||
          receipt.id !== id ||
          receipt.mid !== mid ||
          !receipt.prefix
        )
          return json(result);
        let task = previews.get(ticket);
        if (!task) {
          task = tracker(id, receipt.prefix, !!receipt.followUp);
          previews.set(ticket, task);
          // Drop inactive snapshots even if a chat was closed mid-analysis.
          setTimeout(() => {
            if (previews.get(ticket) === task) previews.delete(ticket);
          }, 15 * 60_000).unref();
        }
        void task.tick(client, AbortSignal.timeout(7000));
        const { preview, html } = task.snapshot();
        return json({ ...result, preview, html });
      }
      return json({}, 400);
    } catch (e) {
      return json(
        { state: failure(e) },
        failure(e) === "login" ? 401 : failure(e) === "permission" ? 403 : 502,
      );
    }
  };
}
