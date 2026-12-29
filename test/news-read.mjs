import test from "node:test";
import assert from "node:assert/strict";
import { readDetail, newsPayload } from "../src/report-read.ts";
import { newsNotice } from "../src/notice.ts";
import { webGuide } from "../src/context.ts";
const tab = (params = []) => ({
  message_id: "m",
  content: [
    {
      toolName: "search_extra_knowledge",
      toolStatus: "success",
      content: [{ tabType: "search-result", params }],
    },
  ],
});
const message = (...messages) => ({ data: { messages } });
async function run(fn, search = true, signal = new AbortController().signal) {
  let attempts = 0;
  const client = async (scoped) => ({
    listMessages: async (id, summary) => {
      assert.equal(id, "c");
      assert.equal(summary, false);
      return fn(++attempts, scoped);
    },
  });
  const result = await readDetail(client, "c", "m", signal, search);
  return { attempts, result, ...(await newsPayload(result, "m", {}, signal)) };
}
test("a timeout retries only detail reads, an empty tab is not a read failure", async () => {
  const r = await run((n) => {
    if (n === 1) throw Object.assign(new Error(), { kind: "timeout" });
    return message(tab());
  });
  assert.equal(r.attempts, 2);
  assert.equal(r.newsUnavailable, false);
  assert.deepEqual(r.news, []);
});
test("missing turn cannot import another turn's sources", async () => {
  const r = await run(() => message({ ...tab(), message_id: "other" }));
  assert.equal(r.attempts, 2);
  assert.equal(r.newsUnavailable, true);
  assert.ok(!r.news);
});
test("transient errors stop after one retry and never drop the numeric response", async () => {
  const r = await run(() => {
    throw Object.assign(new Error(), { kind: "network" });
  });
  assert.equal(r.attempts, 2);
  assert.equal(r.newsUnavailable, true);
  for (const kind of ["auth", "permission", "business", "ssl"]) {
    const x = await run(() => {
      throw Object.assign(new Error(), { kind });
    });
    assert.equal(x.attempts, 1);
    assert.ok(x.newsUnavailable);
  }
});
test("no search leaves one read and cancellation never retries", async () => {
  assert.equal(
    (await run(() => message({ message_id: "m", content: [] }), false))
      .attempts,
    1,
  );
  const controller = new AbortController();
  await assert.rejects(
    run(
      () => {
        controller.abort();
        return message(tab());
      },
      true,
      controller.signal,
    ),
    { name: "AbortError" },
  );
});
test("missing search result gets one retry; distinct messages in all interface locales", async () => {
  const r = await run((n) =>
    n === 1 ? message({ message_id: "m", content: [] }) : message(tab()),
  );
  assert.equal(r.attempts, 2);
  assert.ok(!r.newsUnavailable);
  assert.equal(
    new Set(
      "en zh zh-Hant ja ko es fr de pt ru id vi".split(" ").map(newsNotice),
    ).size,
    12,
  );
  assert.match(webGuide, /Reuse SQL output/);
});
