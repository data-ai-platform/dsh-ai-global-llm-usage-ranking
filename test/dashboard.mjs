import { test } from "node:test";
import assert from "node:assert/strict";
import {
  draftFile,
  reportRef,
  readDashboard,
  fetchDashboard,
} from "../src/dashboard.ts";
const tab = (mid, ref) => ({
  message_id: mid,
  status: 0,
  message_type: "system",
  content: [
    {
      type: "tool-content",
      toolName: "gen_and_render_html",
      toolStatus: "success",
      content: [
        { text: "<input data-params='type=html-file&fileId=" + ref + "' />" },
      ],
    },
  ],
});
test("draft selection excludes old turns, ambiguous files and screenshot slices", () => {
  const first = { name: "report.html" },
    next = { name: "analysis_123_x.html" };
  assert.equal(
    draftFile([first, { name: "slice.png" }], "analysis_123_", false),
    first,
  );
  assert.equal(draftFile([first], "analysis_123_", true), undefined);
  assert.equal(draftFile([first, next], "analysis_123_", true), next);
  assert.equal(
    draftFile([first, { name: "dashboard.html" }], "analysis_123_", false),
    undefined,
  );
});
test("final HTML must match the completed message and successful render", async () => {
  const r = { data: [tab("a", "one"), tab("b", "two")] };
  assert.equal(reportRef(r, "b"), "two");
  assert.equal(reportRef(r, "c"), undefined);
  r.data[1].status = 1;
  assert.equal(reportRef(r, "b"), undefined);
  r.data[1].status = 0;
  r.data[1].content[0].toolStatus = "failed";
  assert.equal(reportRef(r, "b"), undefined);
  assert.equal(
    await readDashboard(
      { name: "a.html", fileUrl: "https://example.com/a.html" },
      AbortSignal.timeout(500),
    ),
    undefined,
  );
  const wrong = await fetchDashboard(
    {
      listMessages: async () => r,
      workspaceFiles: async () => ({ data: [{ name: "two.html" }] }),
    },
    "chat",
    "a",
    null,
  );
  assert.deepEqual(wrong, {});
});

import { tracker } from "../src/progress.ts";
test("live HTML updates and final report are matched separately without signed URLs", async (t) => {
  const html = "<html><body>Test</body></html>";
  const files = [
    {
      name: "analysis_abc_report.html",
      fileUrl:
        "https://dola-singapore-1258344701.cos.ap-singapore.myqcloud.com/report.html?test=private",
    },
  ];
  const api = {
    workspaceFiles: async () => ({ data: files }),
    listMessages: async () => ({ data: [tab("b", "published")] }),
  };
  const signal = AbortSignal.timeout(5000);
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.redirect, "error");
    return new Response(html, {
      headers: { "content-length": String(html.length) },
    });
  });
  const job = tracker("one", "analysis_abc_", true);
  await job.tick(async () => api, signal);
  assert.equal(job.snapshot().html, html);
  assert.ok(!JSON.stringify(job.snapshot()).includes("private"));
  assert.deepEqual(await fetchDashboard(api, "one", "b", signal), {});
  files.push({ ...files[0], name: "published.html" });
  assert.deepEqual(await fetchDashboard(api, "one", "b", signal), { html });
});
