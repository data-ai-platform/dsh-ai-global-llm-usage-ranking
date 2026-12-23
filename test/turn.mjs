import test from "node:test";
import assert from "node:assert/strict";
import { groupResults, evidence } from "../src/turn.ts";
import { reportRef } from "../src/dashboard.ts";
test("one report per conversation in a turn preserves supplements, not duplicate status", () => {
  const a = { id: "c", mid: "a", compact: { grid: [1] } },
    b = { ...a, mid: "b" };
  const groups = groupResults([a, { id: "c", mid: "a" }, b, { ...a, id: "d" }]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].parts, [a, b]);
});
test("completed details and daily values survive a repeated preview and audit table", () => {
  const details = [
    ["model", "12-01"],
    ["abc", "10"],
  ];
  const preview = {
    grid: [["rank"], ["1"]],
    daily: { days: ["d1", "d2"], lines: [{ name: "x", values: [0, null] }] },
  };
  const raw = evidence({ details, grid: [["Audit"], ["ok"]] }, preview);
  const result = JSON.parse(raw.slice(raw.indexOf("{")));
  assert.deepEqual(result.grid, details);
  assert.deepEqual(result.daily, [
    ["Date", "x"],
    ["d1", 0],
    ["d2", null],
  ]);
  const many = evidence(
    {},
    {
      market: {
        dates: Array(366).fill("2026-01-01"),
        lines: Array(10).fill({
          name: "a",
          close: Array(366).fill(12345.1234),
        }),
      },
    },
  );
  assert.equal(JSON.parse(many.slice(many.indexOf("{"))).truncated, true);
});
test("only a completed, unambiguous Python report for this request is recoverable", () => {
  const request = {
    message_type: "user",
    content: "analysis_ab123456_daily.csv",
  };
  const answer = {
    message_type: "system",
    status: 0,
    message_id: "a",
    content: [
      {
        toolName: "execute_python",
        toolStatus: "success",
        text: "analysis_ab123456_dashboard.html",
      },
    ],
  };
  const ref = () => reportRef({ data: [request, answer] }, "a");
  assert.equal(ref(), "analysis_ab123456_dashboard");
  answer.status = 1;
  assert.equal(ref(), undefined);
  answer.status = 0;
  request.content = "analysis_ab123457_daily.csv";
  assert.equal(ref(), undefined);
  request.content = "analysis_ab123456_daily.csv";
  answer.content.push({ text: "analysis_ab123456_other.html" });
  assert.equal(ref(), undefined);
});
import { turnGuard, singleDashboard } from "../src/execution.ts";
import { readDashboard } from "../src/dashboard.ts";
test("match only one real file where the transcript includes two possible names", () => {
  const stem = "analysis_2f3bf6e5_";
  const a = { name: stem + "dashboard.html" },
    b = { name: stem + "btc_eth_sol_30d_dashboard.html" };
  const response = {
    data: [
      { message_type: "user", content: stem + "daily.csv" },
      {
        message_type: "system",
        message_id: "m",
        status: 0,
        content: [{ text: b.name }, { text: a.name }],
      },
    ],
  };
  assert.equal(
    reportRef(response, "m", [a, { name: "template.html" }]),
    stem + "dashboard",
  );
  for (const files of [
    [a, b],
    [a, a],
    [],
    [{ name: "analysis_7e14fcfa_dashboard.html" }],
  ])
    assert.equal(reportRef(response, "m", files), undefined);
});
test("strip only a standalone embedded ECharts distribution, keep size limit on report", async (t) => {
  const file = {
    name: "dashboard.html",
    fileUrl:
      "https://dola-singapore-1258344701.cos.ap-singapore.myqcloud.com/dashboard.html",
  };
  const script =
    "/* Apache Software Foundation */" +
    " ".repeat(800000) +
    't.echarts={};t.version="5.6.0";Object.defineProperty(t,"__esModule",{value:!0})}));';
  let html =
    "<html><script>" + script + "</script><script>recalc()</script></html>";
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(html, {
        headers: { "content-length": String(html.length) },
      }),
  );
  assert.equal(
    (await readDashboard(file, AbortSignal.timeout(1000))).html,
    "<html><script>recalc()</script></html>",
  );
  html = html.replace("Apache", "Other");
  assert.equal(await readDashboard(file, AbortSignal.timeout(1000)), undefined);
});
test("concurrent duplicates and same-turn follow-up reuse one result; fresh turn and session are independent", async () => {
  const guard = turnGuard();
  let n = 0;
  const events = [{ type: "turn/start" }];
  const session = {
    get seq() {
      return events.length;
    },
    eventAt: (i) => events[i],
  };
  const exec = {
    signal: new AbortController().signal,
    agent: { session },
    concludeTurn() {},
  };
  const submit = async () => {
    n++;
    return { text: "done", payload: { id: "c" } };
  };
  const run = () => guard(exec, "question", undefined, submit);
  const pair = await Promise.all([run(), run()]);
  assert.equal(pair[1].payload.reused, true);
  assert.equal((await guard(exec, "extra", "c", submit)).payload.reused, true);
  assert.equal(n, 1);
  events.push({ type: "turn/start" });
  await run();
  assert.equal(n, 2);
  await guard(
    { ...exec, agent: { session: { ...session } } },
    "question",
    undefined,
    submit,
  );
  assert.equal(n, 3);
  const prompt = "对比 BTC、ETH、SOL，生成可交互的 HTML Dashboard。";
  events.push({
    type: "user/message",
    data: {
      source: { kind: "user" },
      content: [{ type: "text", text: prompt }],
    },
  });
  assert.equal(singleDashboard(exec, prompt), true);
  assert.equal(singleDashboard({ ...exec, parent: {} }, prompt), false);
  const more = prompt + "另外导出 CSV";
  events.at(-1).data.content[0].text = more;
  assert.equal(singleDashboard(exec, more), false);
  assert.equal(singleDashboard(exec, prompt), false);
});
