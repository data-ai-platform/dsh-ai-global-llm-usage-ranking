import { setTimeout as delay } from "node:timers/promises";
import type { DomeryApi, DomeryResult } from "./api.ts";
import { collect } from "./verification.ts";

type Reader = (signal: AbortSignal) => Promise<Pick<DomeryApi, "listMessages">>;
type Detail = { events: DomeryResult | null; available: boolean };
export const noNewsInstruction =
  " News retrieval was unavailable. Say that the source check could not be completed. Do not claim there were no matching reports, cite news, infer causes, run more tools or resubmit the analysis.";

// Only read the already completed turn. Never replay a query, file export or search.
export async function readDetail(
  client: Reader,
  id: string,
  mid: string,
  signal: AbortSignal,
  search: boolean,
): Promise<Detail> {
  const budgets = search ? [12000, 18000] : [5000];
  let events: DomeryResult | null = null;
  for (const [index, ms] of budgets.entries()) {
    signal.throwIfAborted();
    if (index) await delay(400, undefined, { signal });
    const scoped = AbortSignal.any([signal, AbortSignal.timeout(ms)]);
    try {
      const api = await client(scoped);
      const result = await api.listMessages(id, false);
      scoped.throwIfAborted();
      const data: any = result?.data;
      const messages = Array.isArray(data) ? data : data?.messages;
      const turn =
        Array.isArray(messages) &&
        messages.find(
          (x) => x?.message_id === mid && x.message_type !== "user",
        );
      if (!turn || !Array.isArray(turn.content)) continue;
      events = result;
      if (!search) return { events, available: true };
      const parts = turn.content.filter(
        (p) => p?.toolName === "search_extra_knowledge",
      );
      // An empty result tab is a successful search. A missing tab is not evidence of zero hits.
      if (
        parts.some(
          (p) =>
            !["failed", "error", "cancelled", "canceled"].includes(
              p.toolStatus,
            ) &&
            Array.isArray(p.content) &&
            p.content.some(
              (t) => t?.tabType === "search-result" && Array.isArray(t.params),
            ),
        )
      )
        return { events, available: true };
    } catch (error) {
      signal.throwIfAborted();
      if (
        !scoped.aborted &&
        error?.kind !== "network" &&
        error?.kind !== "timeout" &&
        error?.name !== "TimeoutError"
      )
        break;
    }
  }
  return { events, available: false };
}

export async function newsPayload(
  detail: Detail,
  mid: string,
  preview: any,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  if (detail.available) {
    try {
      const news = await collect(detail.events, mid, preview, signal);
      signal.throwIfAborted();
      return { news, newsUnavailable: false };
    } catch {
      signal.throwIfAborted();
    }
  }
  return { newsUnavailable: true };
}

// Older receipts did not store the search choice. Keep optional lookups silent there.
export async function restoreNews(
  client: Reader,
  id: string,
  mid: string,
  signal: AbortSignal,
  preview: any,
  requested?: boolean,
) {
  const detail = await readDetail(client, id, mid, signal, requested === true);
  if (requested === undefined && detail.events) {
    const rows = await collect(detail.events, mid, preview, signal).catch(
      () => [],
    );
    signal.throwIfAborted();
    return rows.length ? { news: rows } : {};
  }
  return requested ? newsPayload(detail, mid, preview, signal) : {};
}
