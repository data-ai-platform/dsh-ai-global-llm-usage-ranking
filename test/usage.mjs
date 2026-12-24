import test from "node:test";
import assert from "node:assert/strict";
import { requestUsage } from "../src/usage.ts";
import { parseCsv, assemble } from "../src/usage-data.ts";
import { summarize } from "../src/summary.ts";
import { tracker } from "../src/progress.ts";

test("fixed dataset and model for new requests and follow-ups", () => {
  for (const id of [undefined, "abc"]) {
    const req = requestUsage("排名", id);
    assert.deepEqual(req.repo_info, [
      {
        type: "table_repo",
        values: ["market-97a9fa69-f682-4e5b-a8b1-c34bd30a7295"],
      },
    ]);
    assert.equal(req.model_id, "20210");
    assert.equal(req.thinking_enabled, false);
    assert.ok(!("model" in req));
    assert.equal(req.conversation_id, id);
  }
  assert.throws(() => requestUsage("x", "../"));
});
test("models retain names, ties, zero and unknown shares", () => {
  const { ranking } = assemble([
    parseCsv(
      'model,usage,unit,share_pct,change_pct\nX,0,tokens,,\n"A, V2",12,tokens,22.5,-2\nZ/B-1:free,12,tokens,22.5,0',
    ),
  ]);
  assert.deepEqual(
    ranking.map((x) => x.rank),
    [1, 1, 3],
  );
  assert.equal(ranking[0].model, "A, V2");
  assert.equal(ranking[1].change, 0);
  assert.equal(ranking[2].share, null);
});
test("date gaps and mixed units", () => {
  const days = parseCsv("date,model,requests\n2026-01-01,A,4\n2026-01-03,A,0");
  assert.deepEqual(assemble([days]).daily.lines[0].values, [4, null, 0]);
  assert.equal(assemble([[{ model: "A", tokens: 6 }], days]).daily, undefined);
  for (const t of [
    [
      { model: "A", tokens: 5 },
      { model: "B", requests: 1 },
    ],
    [{ model: "X", usage: 1 }],
    [...days, ...days],
    [{ model: "A", tokens: "" }],
  ])
    assert.deepEqual(assemble([t]), {});
});
test("Chinese markdown fallback and no share inferred from displayed subset", () => {
  const r = summarize("|模型|请求数|\n|---|---|\n|A|12|\n|B|34|");
  assert.equal(r.data.ranking[0].model, "B");
  assert.equal(r.data.ranking[0].share, null);
});
test("unrelated workspace files are ignored", async () => {
  const job = tracker("abc", "analysis_xyz_");
  await job.tick(
    async () => ({
      workspaceFiles: async () => ({
        data: [
          {
            name: "analysis_old_ranking.csv",
            type: "file",
            fileUrl: "https://example.invalid/example.csv",
          },
        ],
      }),
    }),
    new AbortController().signal,
    true,
  );
  assert.equal(job.snapshot().preview.fileCount, 0);
});
test("date-free results survive DSH JSON round trips", () => {
  for (const body of [
    "A finished report",
    "|Model|Tokens|\n|---|---|\n|A|894|",
    "![chart](https://domery.ai/usage.png)",
  ]) {
    const summary = summarize(body);
    assert.deepEqual(JSON.parse(JSON.stringify(summary)), summary);
    assert.equal(summary.dates, "");
  }
});
import { matchesRanking } from "../src/usage-data.ts";
test("clip prior-period rows to the ranked interval and retain gaps", () => {
  const r = [
    { model: "A", tokens: 8, start_date: "2026-12-16", end_date: "2026-12-18" },
  ];
  const d = [9, 16, 18].map((i) => ({
    model: "A",
    tokens: i,
    date: "2026-12-" + String(i).padStart(2, "0"),
  }));
  const result = assemble([r, d]);
  assert.deepEqual(result.daily.lines[0].values, [16, null, 18]);
  assert.ok(matchesRanking(assemble([r]), result));
  assert.ok(!matchesRanking(assemble([[{ ...r[0], tokens: 9 }]]), result));
  assert.equal(
    assemble([r, [{ ...d[0], date: "2026-12-08" }, d[0]]]).daily,
    undefined,
  );
});

for (const [question, expected] of [
  ["分析最近的走势", /直接在报告中画图展示/],
  ["Compare recent trends", /display it directly in the report/],
]) {
  test("request charts visible in the report: " + question, () => {
    for (const id of [undefined, "previous"]) {
      const { content } = requestUsage(question, id);
      assert.match(content, expected);
      assert.doesNotMatch(
        content,
        /echarts|chart.?options|配置文件|chart.?json/i,
      );
    }
  });
}
