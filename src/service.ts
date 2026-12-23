import { fetchDashboard } from "./dashboard.ts";
import { loadChart } from "./source.ts";
import { recoverTrend } from "./progress.ts";
import { language } from "./language.ts";
import { summarize } from "./summary.ts";
import { readFile } from "node:fs/promises";
import { DomeryApiError, makeDomeryApi } from "./api.ts";
import { base, settings } from "./config.ts";
import { start, inspect, valid } from "./usage.ts";
import type { account } from "./account.ts";
export function client(signal?: AbortSignal) {
  return readFile(settings.tokenFile, "utf8")
    .catch(() => "")
    .then((raw) => {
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
      );
    });
}
export function failure(e: unknown) {
  return e instanceof DomeryApiError && e.kind === "auth" ? "login" : "error";
}
export async function launch(q: string, id?: string, signal?: AbortSignal) {
  return start(await client(signal), q, id);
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
) {
  return async (request: Request) => {
    if (
      request.method !== "POST" ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return json({}, 415);
    try {
      const { action, id, mid, locale, callId } = await request.json();
      if (action === "progress" && typeof callId === "string")
        return json(active.get(callId)?.() ?? {});
      if (action === "login") return json(await auth.login(language(locale)));
      if (action === "account") return json(await auth.status());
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
      if (action === "status")
        return json(await status(id, mid, request.signal));
      return json({}, 400);
    } catch (e) {
      return json({ state: failure(e) }, failure(e) === "login" ? 401 : 502);
    }
  };
}
