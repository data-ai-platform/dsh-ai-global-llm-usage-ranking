const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
export function datesIn(text: string) {
  const out = new Set<string>();
  for (const m of text
    .normalize("NFKC")
    .matchAll(
      /\b(20\d{2})\s*[-年/.]\s*(\d{1,2})\s*[-月/.]\s*(\d{1,2})(?!\d)|\b([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(20\d\d)\b|\b(\d{1,2})\s+([a-z]{3,9})\s+(20\d\d)\b/gi,
    )) {
    const y = m[1] || m[6] || m[9],
      mo = m[2]
        ? +m[2]
        : months.indexOf((m[4] || m[8]).toLowerCase().slice(0, 3)) + 1,
      d = +(m[3] || m[5] || m[7]);
    const iso =
      y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    if (
      Number.isFinite(Date.parse(iso)) &&
      Date.parse(iso) < Date.now() + 50400000 &&
      new Date(iso).toISOString().startsWith(iso)
    )
      out.add(iso);
    if (out.size === 3) break;
  }
  return [...out];
}
export function theme(text: string) {
  if (/bitcoin|比特[币幣]|\bBTC\b/i.test(text)) {
    if (
      /(?:five worst|steepest daily|跌幅.*(?:五|5)|五.*跌幅|13\.98%.*(?:Feb|2月))/i.test(
        text,
      )
    )
      return "btc-annual";
    if (/46\.1%/.test(text) && /Q4|第四季/i.test(text)) return "btc-quarter";
    if (/liquidat|爆仓|清算|清算額/i.test(text)) return "liquidations";
    if (/ETF/i.test(text) && /inflow|流入/i.test(text)) return "etf-in";
    if (/ETF/i.test(text) && /outflow|流出/i.test(text)) return "etf-out";
  }
  return "";
}
export function sourceKind(s: any) {
  if (
    s.official ||
    /^(?:apple\.com|investor\.apple\.com|investor\.nvidia\.com|ir\.tesla\.com|abc\.xyz|api-docs\.deepseek\.com|sec\.gov|openai\.com|anthropic\.com|openrouter\.ai)$/.test(
      s.host,
    )
  )
    return "official";
  if (
    /(?:forecast|prediction|opinion|could|may |might |猜测|预测|或将|推测|传闻|rumou?r)/i.test(
      s.title,
    )
  )
    return "opinion";
  return "news";
}

// Match a narrowly defined shared fact, not just two headlines about one company.
export function eventKey(raw: string) {
  const t = raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, "$1");
  const version = t.match(
    /deepseek[ -]v([0-9.]+)[ -](flash|pro)[ -](?:20\d{2})?(\d{4})\b/,
  );
  if (version) {
    const topic = /open weights|open.source|开源|開源|オープンソース/.test(t)
      ? "weights"
      : /computer use|电脑操作|電腦操作|计算机使用|電腦使用/.test(t)
        ? "computer"
        : "";
    if (topic)
      return ["deepseek", version[1], version[2], version[3], topic].join("-");
  }
  if (/bitcoin|比特[币幣]|\bbtc\b/.test(t)) {
    const threshold = t.match(
      /(?:below|under|跌破|失守)\s*(?:us)?\$?\s*(\d{4,6})\b/,
    )?.[1];
    if (threshold) return "btc-below-" + threshold;
  }
  const issuer = t.match(/apple|苹果|蘋果|\baapl\b/)
    ? "aapl"
    : /nvidia|英伟达|輝達|\bnvda\b/.test(t)
      ? "nvda"
      : "";
  const quarter = t.match(/q([1-4])|第([一二三四])季/);
  if (issuer && quarter && /earnings|results|财报|財報|財務報告|業績/.test(t))
    return (
      issuer + "-earnings-" + (quarter[1] || "一二三四".indexOf(quarter[2]) + 1)
    );
  return "";
}

export function topicIndex(title: string) {
  if (/earnings|quarterly results|results.*quarter|财报|財報/i.test(title))
    return 1;
  if (/liquidat|清算|爆仓/i.test(title)) return 2;
  if (/plung|drop|fall|crash|slid|tumble|跌/i.test(title)) return 3;
  if (/surge|jump|rise|rally|涨/i.test(title)) return 4;
  if (/release|update|launch|发布|更新/i.test(title)) return 5;
  return 0;
}
// Keep every citation accessible while folding coverage of one observed move or version.
export function coverageGroups(items: any[], model: boolean) {
  const groups = new Map<string, any[]>();
  const releases = new Set(
    items
      .filter((x) => model && x.s.official && x.type === 0)
      .map((x) => x.subject),
  );
  for (const x of items) {
    const { s, m, subject } = x;
    const topic = topicIndex(s.title);
    const version =
      model &&
      /\d{8}/.test(subject) &&
      !/pricing|routing|定价|路由/i.test(s.title);
    const explainer =
      version &&
      x.type !== 0 &&
      /what (?:has )?changed|explained|explainer|解读|新变化|变化详解/i.test(
        s.title,
      );
    const releaseArticle =
      version &&
      releases.has(subject) &&
      x.type !== 2 &&
      !/outage|deprecat|retir|故障|下线/i.test(s.title) &&
      (x.type === 0 ||
        /release|ships?|rolls? out|update|launch|open.source|发布|更新|上线|what changed/i.test(
          s.title,
        ));
    const key = releaseArticle
      ? subject + "/coverage"
      : explainer
        ? subject + "/explainer"
        : version
          ? subject +
            (x.type === 1
              ? "/review/" + s.date
              : x.type === 2
                ? "/context/" + s.date
                : "/coverage")
          : !model && m && topic
            ? [subject, m.date, topic].join("/")
            : s.url;
    const group = groups.get(key) || [];
    group.push(x);
    groups.set(key, group);
  }
  return [...groups.values()];
}
