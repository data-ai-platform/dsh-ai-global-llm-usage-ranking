import { randomUUID } from "node:crypto";
// Only an explicit confirmation for this running invocation may unblock it.
export function confirmations() {
  const waiting = new Map<string, () => void>();
  function wait(signal: AbortSignal, display: (token: string) => void) {
    signal.throwIfAborted();
    return new Promise<void>((resolve, reject) => {
      const token = randomUUID();
      function clear() {
        waiting.delete(token);
        signal.removeEventListener("abort", cancel);
      }
      function cancel() {
        clear();
        reject(signal.reason);
      }
      waiting.set(token, () => {
        clear();
        resolve();
      });
      signal.addEventListener("abort", cancel, { once: true });
      try {
        display(token);
      } catch (e) {
        clear();
        reject(e);
      }
    });
  }
  function confirm(token: string) {
    const finish = waiting.get(token);
    if (!finish) return false;
    finish();
    return true;
  }
  return { wait, confirm };
}
