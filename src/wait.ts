import { setTimeout as sleep } from "node:timers/promises";
import { DomeryApiError } from "./api.ts";

// Poll the confirmed message only. A pending analysis has no overall deadline.
export async function waitForAnalysis(
  read: (signal: AbortSignal) => Promise<{ state: string }>,
  signal: AbortSignal,
  intervalMs = 6000,
) {
  let errors = 0,
    missing = 0;
  for (;;) {
    signal.throwIfAborted();
    try {
      const { state } = await read(signal);
      signal.throwIfAborted();
      errors = 0;
      if (state === "unresolved") {
        if (++missing >= 4) return "unresolved";
      } else {
        missing = 0;
        if (state !== "pending") return state;
      }
    } catch (e) {
      signal.throwIfAborted();
      if (e instanceof DomeryApiError && e.kind === "permission")
        return "permission";
      if (e instanceof DomeryApiError && e.kind === "auth") return "login";
      if (++errors >= 3) return "error";
    }
    await sleep(intervalMs * Math.max(1, errors), undefined, { signal });
  }
}
