type Row = Record<string, unknown>;
export function parseCsv(text: string): Row[] {
  const lines: string[][] = [];
  let cell = "",
    line: string[] = [],
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      line.push(cell.trim());
      cell = "";
      if (line.length > 80) return [];
      if (c === "\n") {
        if (line.some(Boolean)) lines.push(line);
        line = [];
      }
      if (lines.length > 5001) return [];
    } else cell += c;
  }
  const [keys, ...rows] = lines;
  if (
    quoted ||
    !keys ||
    new Set(keys).size !== keys.length ||
    rows.some((r) => r.length !== keys.length)
  )
    return [];
  return rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])));
}
const number = (v: unknown) =>
  v != null &&
  /^[-+]?\d+([.]\d+)?([eE][+-]?\d+)?$/.test(String(v).trim()) &&
  Number.isFinite(Number(v))
    ? Number(v)
    : null;
function date(v: unknown) {
  const d =
    v instanceof Date
      ? v.toISOString().slice(0, 10)
      : String(v ?? "")
          .trim()
          .replace(/(?:T| )00:00:00(?:[.]0+)?(?:Z|[+]00:00)?$/, "")
          .replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  return /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().startsWith(d)
    ? d
    : null;
}
type Item = {
  model: string;
  usage: number;
  rank: number;
  share: number | null;
  change: number | null;
};
export type Preview = {
  platformTotal?: number;
  unit?: string;
  dates?: string;
  ranking?: Item[];
  grid?: string[][];
  fileCount?: number;
  daily?: {
    days: string[];
    lines: { name: string; values: (number | null)[] }[];
  };
};
function pct(v: unknown) {
  return number(String(v ?? "").replace(/%$/, ""));
}
function table(rows: Row[]): Preview | undefined {
  if (!rows.length || rows.length > 5000) return;
  const totals = new Set<number | null>();
  const items: Item[] = [],
    series = new Map<string, Map<string, number>>(),
    seen = new Set<string>();
  let unit = "",
    dates = "",
    daily = false;
  for (const raw of rows) {
    const r = Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [
        k.toLowerCase().replace(/[\s_]/g, ""),
        v,
      ]),
    );
    const model = String(
      r.model ?? r.modelname ?? r.modelid ?? r.模型 ?? r.模型名称 ?? "",
    ).trim();
    const tokens =
      r.tokens ?? r.totaltokens ?? r.tokencount ?? r.token用量 ?? r.token数;
    const requests =
      r.requests ?? r.totalrequests ?? r.requestcount ?? r.请求数 ?? r.请求量;
    if (tokens != null && requests != null) return;
    const inferred =
      tokens != null ? "tokens" : requests != null ? "requests" : "";
    const metric = String(r.unit ?? r.单位 ?? inferred)
      .toLowerCase()
      .replace(/^(token|request)$/, "$1s");
    const usage = number(inferred ? (tokens ?? requests) : (r.usage ?? r.用量));
    if (
      !model ||
      model.length > 100 ||
      /https?:|[\x00-\x1f]/i.test(model) ||
      usage === null ||
      usage < 0 ||
      !["tokens", "requests"].includes(metric) ||
      (inferred && metric !== inferred) ||
      (unit && unit !== metric)
    )
      return;
    unit = metric;
    const day = r.date ?? r.日期;
    if (day != null) {
      const d = date(day);
      if (!d || items.length) return;
      daily = true;
      if (!series.has(model)) series.set(model, new Map());
      const line = series.get(model)!;
      if (line.has(d)) return;
      line.set(d, usage);
    } else {
      if (daily || seen.has(model)) return;
      seen.add(model);
      const start = date(r.startdate),
        end = date(r.enddate);
      if ((r.startdate || r.enddate) && (!start || !end || start > end)) return;
      const range = start && end ? start + " – " + end : "";
      if (items.length && range !== dates) return;
      dates = range;
      const share = pct(r.sharepct ?? r["share%"] ?? r["份额%"] ?? r["占比%"]);
      const change = pct(r.changepct ?? r["change%"] ?? r["环比%"]);
      totals.add(number(r.platformtotal));
      items.push({
        model,
        usage,
        rank: 0,
        share: share !== null && share >= 0 && share <= 100 ? share : null,
        change: change !== null && change >= -100 ? change : null,
      });
    }
  }
  if (daily) {
    const keys = [...series.values()].flatMap((l) => [...l.keys()]).sort();
    const days = [];
    for (
      let ms = Date.parse(keys[0]);
      ms <= Date.parse(keys.at(-1)!);
      ms += 86400000
    ) {
      if (days.length >= 366) return;
      days.push(new Date(ms).toISOString().slice(0, 10));
    }
    if (days.length < 2) return;
    return {
      unit,
      daily: {
        days,
        lines: [...series].slice(0, 10).map(([name, l]) => ({
          name,
          values: days.map((d) => l.get(d) ?? null),
        })),
      },
    };
  }
  const ranking = items.sort((a, b) => b.usage - a.usage).slice(0, 10);
  const denominator = [...totals][0];
  const sum = items.reduce((a, r) => a + r.usage, 0);
  const verified =
    totals.size === 1 &&
    denominator != null &&
    Number.isSafeInteger(denominator) &&
    denominator > sum &&
    items.every(
      (r) =>
        r.share === null ||
        Math.abs(r.share - (100 * r.usage) / denominator) <= 0.051,
    );

  ranking.forEach((x, i) => {
    x.rank =
      i && x.usage === ranking[i - 1].usage ? ranking[i - 1].rank : i + 1;
    x.share = verified
      ? Number(((100 * x.usage) / denominator!).toFixed(5))
      : null;
  });
  return {
    unit,
    dates,
    ...(verified ? { platformTotal: denominator! } : {}),
    ranking,
    grid: [
      ["rank", "model", unit, "share_pct", "change_pct"],
      ...ranking.map((x) => [
        String(x.rank),
        x.model,
        String(x.usage),
        String(x.share ?? ""),
        String(x.change ?? ""),
      ]),
    ],
  };
}
export function assemble(tables: Row[][]): Preview {
  const data = tables.map(table).filter(Boolean) as Preview[];
  const ranking = data.find((t) => t.ranking);
  const trend = data.find(
    (t) => t.daily && (!ranking || t.unit === ranking.unit),
  );
  if (!ranking) return trend ?? {};
  if (trend?.daily) {
    const { days, lines } = trend.daily;
    const indices = days
      .map((_, i) => i)
      .filter(
        (i) =>
          !ranking.dates ||
          (days[i] >= ranking.dates.slice(0, 10) &&
            days[i] <= ranking.dates.slice(-10)),
      );
    const scoped = ranking.ranking!.flatMap((x) => {
      const l = lines.find((l) => l.name === x.model);
      if (!l) return [];
      const values = indices.map((i) => l.values[i]);
      return values.some((v) => v != null) ? [{ name: l.name, values }] : [];
    });
    if (indices.length >= 2 && scoped.length)
      ranking.daily = { days: indices.map((i) => days[i]), lines: scoped };
  }
  return ranking;
}
export function matchesRanking(saved: Preview, next: Preview) {
  return (
    !!saved?.dates &&
    saved.dates === next?.dates &&
    saved.unit === next.unit &&
    !!saved.ranking?.length &&
    saved.ranking.length === next.ranking?.length &&
    saved.ranking.every(
      (r, i) =>
        r.model === next.ranking![i].model &&
        r.usage === next.ranking![i].usage,
    )
  );
}
