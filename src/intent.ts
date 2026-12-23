// Presentation only. Never submit a second query to change the view.
export function intent(question = "", usage = false) {
  const q = question.toLowerCase();
  const trend = /趋势|走势|曲线|逐日|每天|每日|trend|daily|over time/.test(q);
  const compare =
    /对比|比较|分别|排名|排行|前[一二三四五六七八九十\d]|谁|哪些|compare|versus|\bvs\b|rank|top\s*\d|which|[、]|\b(and|with)\b/.test(
      q,
    );
  const explicit = /画图|图表|可视化|chart|graph|plot/.test(q);
  const scalar =
    !explicit &&
    !trend &&
    !compare &&
    /多少|几[个次名]|how (much|many)|what (is|was)|只要数字|只给数字|仅数字|just the number|^why\b|为什么|原因/.test(
      q,
    );
  const prose =
    !explicit &&
    /原因|为什么|^why\b|只要数字|只给数字|仅数字|just the number/i.test(q);
  if (usage) {
    const rank = /排名|排行|rank|top\s*\d|前[十五三\d]/.test(q);
    return {
      scalar: scalar || prose,
      preferred:
        trend && !rank
          ? "trend"
          : /份额|占比|share/.test(q) && !rank
            ? "share"
            : "ranking",
    };
  }
  const modes = [
    [/相关|correlat/, "heat"],
    [/回撤|drawdown/, "drawdown"],
    [/成交额|turnover/, "turnover"],
    [/波动|volatility/, "interactive"],
    [/收益|涨跌|表现|return|perform/, "indexed"],
  ] as const;
  const hits = modes.filter(([re]) => re.test(q));
  return {
    scalar: prose || (scalar && hits.length <= 1),
    preferred: hits.length === 1 ? hits[0][1] : "indexed",
  };
}
