import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { continuations, continueChat } from "../src/resume.ts";
import { chatControl, priorAnalysis } from "../src/execution.ts";

for (const [value, expected] of [
  ["已登录，请继续分析", "resume"],
  ["Signed in, please continue", "resume"],
  ["请继续刚才的分析", "resume"],
  ["Resume the previous analysis", "resume"],
  ["已登录", "login"],
  ["I'm logged in", "login"],
  ["不要继续分析", undefined],
  ["What does ‘continue analysis’ mean?", undefined],
  ["继续分析 ETH 的波动率", undefined],
  ["I am not signed in", undefined],
]) {
  test("chat control: " + value, () =>
    assert.equal(chatControl(value), expected),
  );
}
const startTurn = { type: "turn/start" };
const usr = (text) => ({
  type: "user/message",
  data: { source: { kind: "user" }, content: [{ type: "text", text }] },
});
function session(events) {
  return {
    agent: { session: { seq: events.length, eventAt: (i) => events[i] } },
  };
}
const tool = "us_stock_analyze",
  held = { state: "login", ticket: "test", kind: "us-stock-analysis" };
const history = [
  startTurn,
  usr("Analyze AAPL"),
  { type: "tool/call", data: { name: tool, callId: "c" } },
  {
    type: "tool/result",
    sourceEventSeqs: [2],
    data: { message: { toolCallId: "c" }, meta: held },
  },
];
const ask = [startTurn, usr("已登录，请继续分析")];
test("only the verified originating result in this chat is eligible", () => {
  const prior = (...h) => priorAnalysis(session([...h, ...ask]), tool);
  assert.equal(prior(...history), held);
  assert.equal(prior(...history, startTurn, usr("已登录")), held);
  assert.equal(
    prior(...history, startTurn, usr("Compose an email")),
    undefined,
  );
  assert.equal(prior(...history, { type: "session/end-seed" }), undefined);
  assert.equal(
    prior(...history.slice(0, -1), { ...history[3], sourceEventSeqs: [1] }),
    undefined,
  );
  assert.equal(prior(...history, { ...history[3] }), undefined);
  assert.equal(
    priorAnalysis(session([...history, ...ask]), "crypto_analyze"),
    undefined,
  );
  assert.equal(prior(), undefined);
});
test("chat + card share the original task; login alone is read-only", async () => {
  const dir = await mkdtemp(join(tmpdir(), "dual-"));
  try {
    const q = continuations("qa", 5000, dir);
    let n = 0,
      state = "pending";
    const meta = {
      state: "login",
      ticket: q.hold(async () => {
        n++;
        return { id: "c", mid: "m" };
      }),
    };
    const run = (submit, zh = true, m = meta) =>
      continueChat(
        m,
        submit,
        zh,
        q,
        async (id, mid) => {
          assert.deepEqual([id, mid], ["c", "m"]);
          return { state };
        },
        failure,
      );
    assert.match((await run(false)).text, /尚未提交/);
    assert.equal(n, 0);
    const [a, b] = await Promise.all([run(true), q.resolve(meta.ticket, true)]);
    assert.match(a.text, /正在进行/);
    assert.equal(b.id, "c");
    assert.equal(n, 1);
    state = "ready";
    assert.match((await run(true, false)).text, /report is ready/);
    assert.equal(n, 1);
    assert.match(
      (await run(true, true, { state: "pending", id: "c", mid: "m" })).text,
      /已完成/,
    );
    assert.equal(n, 1);
    assert.match(
      (await run(true, true, { state: "login", ticket: "expired" })).text,
      /已失效/,
    );
    assert.equal(n, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
import { makeDomeryApi } from "../src/api.ts";
import { failure } from "../src/service.ts";
test("one explicit continuation, read-only receipt on reload and restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "receipt-"));
  try {
    const q = continuations("test", 5000, dir);
    let n = 0;
    const ids = { id: "abc", mid: "def" };
    const key = q.hold(async () => {
      n++;
      return ids;
    });
    assert.deepEqual(await q.resolve(key, false), { available: true });
    assert.deepEqual(await q.resolve("../" + key, true), {});
    assert.equal(n, 0);
    assert.deepEqual(
      await Promise.all([q.resolve(key, true), q.resolve(key, true)]),
      [ids, ids],
    );
    assert.deepEqual(
      await continuations("test", 5000, dir).resolve(key, true),
      ids,
    );
    assert.equal(n, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("do not retry ambiguous submissions", async () => {
  let n = 0;
  const q = continuations("test");
  const key = q.hold(async () => {
    n++;
    throw Error("network");
  });
  for (const submit of [true, false, true])
    await assert.rejects(q.resolve(key, submit));
  assert.equal(n, 1);
});
test("access denied and network errors do not trigger sign-in", async () => {
  for (const [status, body, expected] of [
    [403, "Forbidden", "permission"],
    [401, "", "login"],
    [503, "unauthorized", "error"],
    [429, "token limit", "error"],
    [200, '{"code":403}', "permission"],
    [200, '{"code":100,"message":"token usage exceeded"}', "error"],
  ]) {
    const api = makeDomeryApi(
      { apiUrl: "https://example.test", timeoutMs: 500, token: "mock" },
      async () => new Response(body, { status }),
    );
    await assert.rejects(api.listMessages("c"), (e) => failure(e) === expected);
  }
});
