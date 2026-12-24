import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { continuations } from "../src/resume.ts";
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
