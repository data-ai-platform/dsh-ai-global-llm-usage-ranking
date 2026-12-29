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
  search?: boolean;
};
type Entry = { done?: boolean; start: () => Promise<IDs>; task?: Promise<IDs> };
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
        const { id, mid, startedAt, prefix, followUp, search, finishedAt } =
          JSON.parse(await readFile(path, "utf8"));
        return {
          id,
          mid,
          ...(typeof search === "boolean" ? { search } : {}),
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
    if (entries.has(key)) entries.get(key)!.done = true;
    try {
      await writeFile(temp, JSON.stringify(ids), { flag: "wx", mode: 0o600 });
      await rename(temp, path);
    } catch {
      /* The result remains usable if timing metadata cannot be saved. */
    }
    return ids.finishedAt;
  }
  return {
    hold,
    resolve,
    finish,
    busy: () => Array.from(entries.values()).some((e) => !e.done),
  };
}

// The chat entry has no submission callback. It can only redeem a trusted
// receipt through the same resolver as the button, or inspect existing IDs.
export async function continueChat(
  meta: any,
  submit: boolean,
  zh: boolean,
  pending: Pick<ReturnType<typeof continuations>, "resolve">,
  inspect: (id: string, mid: string) => Promise<{ state: string }>,
  failure: (e: unknown) => string,
) {
  const say = (cn: string, en: string) => ({
    text: zh ? cn : en,
    payload: { reused: true },
  });
  const missing = () =>
    say(
      "找不到可唯一确认的原分析。请说明要继续哪一项；没有新建任务。",
      "Which analysis do you want to continue? No new task was started.",
    );
  if (!meta) return missing();
  try {
    let ids = meta.id && meta.mid ? { id: meta.id, mid: meta.mid } : undefined;
    if (!ids) {
      if (meta.state !== "login" || !meta.ticket) return missing();
      const receipt = await pending.resolve(meta.ticket, submit);
      if ("id" in receipt && receipt.id && receipt.mid)
        ids = { id: receipt.id, mid: receipt.mid };
      else if ("available" in receipt)
        return say(
          "原分析尚未提交。回复“继续分析”或点原卡片即可，两种方式任选其一。",
          "The original analysis has not been submitted. Reply “continue analysis” or use the original button; either is enough.",
        );
      else
        return say(
          "原分析的待提交请求已失效，没有新建任务。如仍需要分析，请重新发送原问题。",
          "The unsubmitted request has expired. No new task was started. To start again, resend the original question.",
        );
    }
    const { state } = await inspect(ids.id, ids.mid);
    if (state === "ready")
      return say(
        "原分析已完成，报告已就绪，没有重复提交。",
        "The original analysis is complete and the report is ready. No duplicate request was sent.",
      );
    if (state === "pending")
      return say(
        "原分析正在进行，进度和结果会显示在原报告中，无需再点继续。",
        "The original analysis is running. The original report will update; no further click is needed.",
      );
    if (state === "needs-input")
      return say(
        "原分析需要补充信息，没有重新提交。",
        "The original analysis needs more input. It was not resubmitted.",
      );
    if (state === "failed" || state === "stopped")
      return say(
        "原分析已停止或失败，没有自动重试。",
        "The original analysis stopped or failed and was not retried.",
      );
    return say(
      "已找到原任务，暂时还没有可确认的结果，没有重发。",
      "The original task was found, but its status is not yet confirmed. It was not resubmitted.",
    );
  } catch (e) {
    const state = failure(e);
    if (state === "login")
      return say(
        "当前凭据无效，请先完成登录，再回复“继续分析”即可。",
        "Please finish signing in, then reply “continue analysis”.",
      );
    if (state === "permission")
      return say(
        "当前账号无权访问这项分析，没有重试。",
        "This account does not have access to the analysis. No retry was made.",
      );
    return say(
      "暂时无法确认原任务状态。为避免重复提交，没有另开一单。",
      "The original task status could not be confirmed. No additional task was started.",
    );
  }
}
