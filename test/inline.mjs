import { test } from "node:test";
import assert from "node:assert/strict";
import { intent } from "../src/intent.ts";
test("single metrics and explanations start with prose", () => {
  for (const q of [
    "英伟达最近30天最大回撤是多少？",
    "How much did BTC fall?",
    "为什么跌了？",
  ])
    assert.equal(intent(q).scalar, true);
  for (const q of [
    "比较 BTC 和 ETH 的走势",
    "How much did BTC and ETH gain?",
    "画图看看回撤是多少",
  ])
    assert.equal(intent(q).scalar, false);
});
test("the requested comparison selects the initial plot", () => {
  for (const [q, m] of [
    ["BTC 成交额", "turnover"],
    ["Correlation matrix", "heat"],
    ["看回撤曲线", "drawdown"],
    ["分析波动率", "interactive"],
    ["对比走势、波动率和回撤", "indexed"],
  ])
    assert.equal(intent(q).preferred, m);
  for (const [q, m] of [
    ["过去七天的每日趋势", "trend"],
    ["比较平台份额", "share"],
    ["Top 10 usage and daily trends", "ranking"],
  ])
    assert.equal(intent(q, true).preferred, m);
});

test("single-question punctuation and requested metrics", () => {
  assert.equal(intent("过去 30 天，英伟达最大回撤是多少？").scalar, true);
  assert.equal(intent("为什么 BTC 和 ETH 跌幅不一样？").scalar, true);
  assert.equal(intent("Show the drawdown trend").preferred, "drawdown");
  assert.equal(intent("对比成交额走势").preferred, "turnover");
});
