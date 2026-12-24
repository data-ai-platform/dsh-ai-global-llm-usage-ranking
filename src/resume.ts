import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir, writeFile, readFile, rename } from "node:fs/promises";

type IDs = {
  id: string;
  mid: string;
  startedAt?: number;
  finishedAt?: number;
  prefix?: string;
  followUp?: boolean;
};
type Entry = { start: () => Promise<IDs>; task?: Promise<IDs> };
// Only an original tool invocation can issue a continuation. No questions,
// tokens or authorization links are written to the receipt.
export function continuations(
  name: string,
  ttl = 30 * 60_000,
  root = homedir(),
) {
  const dir = join(root, ".dsh", name, "receipts");
  const entries = new Map<string, Entry>();
  function hold(start: Entry["start"]) {
    const key = randomUUID();
    entries.set(key, { start });
    setTimeout(() => entries.delete(key), ttl).unref();
    return key;
  }
  async function resolve(key: string, submit: boolean) {
    if (typeof key !== "string" || !/^[-0-9a-f]{36}$/.test(key)) return {};
    const path = join(dir, key + ".json");
    const entry = entries.get(key);
    if (!entry) {
      try {
        const { id, mid, startedAt, prefix, followUp, finishedAt } = JSON.parse(
          await readFile(path, "utf8"),
        );
        return {
          id,
          mid,
          ...(finishedAt ? { finishedAt } : {}),
          ...(startedAt && prefix ? { startedAt, prefix, followUp } : {}),
        };
      } catch {
        return {};
      }
    }
    if (!entry.task && !submit) return { available: true };
    // Share even a rejected submission with an ambiguous outcome. Never
    // resend on refresh or after a dropped response.
    if (!entry.task)
      entry.task = entry
        .start()
        .then(async (ids) => {
          try {
            await mkdir(dir, { recursive: true, mode: 0o700 });
            await writeFile(path, JSON.stringify(ids), {
              flag: "wx",
              mode: 0o600,
            });
          } catch {
            /* A receipt failure must never cause a second submission. */
          }
          return ids;
        })
        .catch((e) => {
          if (e?.kind === "auth") entry.task = undefined;
          throw e;
        });
    return entry.task;
  }
  // Persist the first observed completion, never the time a history view opens.
  async function finish(key: string, id: string, mid: string) {
    const ids = await resolve(key, false);
    if (!("id" in ids) || ids.id !== id || ids.mid !== mid || !ids.startedAt)
      return;
    if (ids.finishedAt) return ids.finishedAt;
    const path = join(dir, key + ".json");
    const temp = path + "." + randomUUID();
    ids.finishedAt = Date.now();
    try {
      await writeFile(temp, JSON.stringify(ids), { flag: "wx", mode: 0o600 });
      await rename(temp, path);
    } catch {
      /* The result remains usable if timing metadata cannot be saved. */
    }
    return ids.finishedAt;
  }
  return { hold, resolve, finish };
}
