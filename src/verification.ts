import { trust } from "./relevance.ts";
import { stories, type Story } from "./context.ts";
import { evidence, statsPage } from "./signals.ts";
import { datesIn } from "./chronology.ts";

// Fetch only public article paths on known hosts. No credentials, query, cross-path redirects or scripts.
const publishers = new Set([
  "tlt.ng",
  "cryptonite.ae",
  "finobird.com",
  "coinalertnews.com",
  "news.yesky.com",
  "news.qq.com",
  "tsnmedia.org",
  "ir.amd.com",
  "investor.costco.com",
  "ir.netflix.net",
  "investor.meta.com",
  "about.fb.com",
  "blog.google",
  "blogs.microsoft.com",
  "ir.broadcom.com",
  "ir.intel.com",
  "wallstreetobserver.com",
  "usnewspulse.com",
  "ideabosque.com",
  "techstudioweb.in",
  "koodla.co",
  "reuters.com",
  "coindesk.com",
  "cointelegraph.com",
  "theblock.co",
  "coinbase.com",
  "binance.com",
  "sec.gov",
  "apple.com",
  "nvidia.com",
  "openai.com",
  "anthropic.com",
  "openrouter.ai",
  "api-docs.deepseek.com",
  "huggingface.co",
  "microsoft.com",
  "cnbc.com",
  "apnews.com",
  "csai.kr",
  "hollowpointtrading.com",
  "cbgc.scol.com.cn",
  "cnenergynews.cn",
  "kalkine.com",
  "shattered.io",
  "analyticsinsight.ae",
  "gate.com",
  "investor.apple.com",
  "investor.nvidia.com",
  "ir.tesla.com",
  "abc.xyz",
  "ir.aboutamazon.com",
  "nasdaq.com",
  "businesswire.com",
  "prnewswire.com",
  "bitcoinmagazine.com",
  "decrypt.co",
  "ai.codigital.co.jp",
  "themodelatlas.com",
  "news.shavacadu.com",
]);
export function allowed(raw: string) {
  try {
    const u = new URL(raw);
    return (
      u.protocol === "https:" &&
      publishers.has(u.hostname.replace(/^www\./, "")) &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      /^\/[\w\-/.,]{3,250}$/.test(u.pathname) &&
      !/(?:logout|login|subscribe|callback|oauth|account|redirect|\/api\/)/i.test(
        u.pathname,
      )
    );
  } catch {
    return false;
  }
}
const cache = new Map<string, { until: number; value: Promise<string> }>();
async function page(url: string, signal: AbortSignal) {
  if (!allowed(url)) return "";
  const hit = cache.get(url);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = (async () => {
    const request = (path: string) =>
      fetch(path, {
        redirect: "manual",
        credentials: "omit",
        signal,
        headers: { Accept: "text/html" },
      });
    let res = await request(url);
    // Some publishers canonicalize articles to exactly the same path plus a slash.
    if ([301, 308].includes(res.status)) {
      const location = res.headers.get("location");
      await res.body?.cancel();
      if (
        !location ||
        url.endsWith("/") ||
        !allowed(url + "/") ||
        new URL(location, url).href !== url + "/"
      )
        return "";
      res = await request(url + "/");
    }
    if (
      !res.ok ||
      !res.headers.get("content-type")?.includes("text/html") ||
      !res.body
    ) {
      await res.body?.cancel();
      return "";
    }
    const reader = res.body.getReader(),
      decode = new TextDecoder();
    let bytes = 0,
      body = "";
    try {
      while (bytes < 320000) {
        const r = await reader.read();
        if (r.done) break;
        bytes += r.value.length;
        body += decode.decode(r.value, { stream: true });
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    return body.slice(0, 320000);
  })().catch(() => "");
  if (cache.size >= 24) cache.delete(cache.keys().next().value!);
  cache.set(url, { until: Date.now() + 600000, value });
  const html = await value;
  if (!html) cache.delete(url);
  return html;
}
function plaintext(html: string) {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]{0,2048}>/g, " ")
    .replace(/&(?:nbsp|amp|#x200b);|\s+/gi, " ")
    .trim();
}
export function verified(s: Story, html: string) {
  if (!html) return s;
  const meta = html
    .match(/<meta\b[^>]{0,600}>/gi)
    ?.find((x) =>
      /["'](?:article:published_time|datePublished|pubdate|parsely-pub-date|cXenseParse:recs:publishtime|sailthru.date)["']/i.test(
        x,
      ),
    );
  const text = plaintext(html);
  const printDate =
    s.host === "usnewspulse.com"
      ? text.match(
          /\bPublished Date:\s*([A-Za-z]{3,9}\.?\s+\d{1,2},?\s+20\d{2})/i,
        )?.[1]
      : "";
  const raw =
    printDate ||
    meta?.match(/content=["']([^"']+)/i)?.[1] ||
    html.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1] ||
    html.match(
      /<time\b(?=[^>]{0,400}\b(?:itemprop|class)=["'][^"']*\b(?:datePublished|published|entry-date)\b[^"']*["'])[^>]{0,400}\bdatetime=["']([^"']+)/i,
    )?.[1] ||
    text.match(/Published Date:\s*(.{8,22})/i)?.[1] ||
    "";
  const date = datesIn(raw)[0],
    modified = datesIn(
      html.match(/"dateModified"\s*:\s*"([^"]+)"/i)?.[1] || "",
    )[0];
  const body = text.slice(
    Math.max(0, text.toLowerCase().indexOf(s.title.toLowerCase().slice(0, 16))),
    4000,
  );
  const mentioned = s.mentioned?.length
    ? s.mentioned
    : datesIn(body.slice(0, 550)).filter((d) => d !== date && d !== modified);
  return {
    ...s,
    ...(date ? { date, checked: true, indexed: s.date } : {}),
    ...(modified && modified !== date ? { modified } : {}),
    ...(mentioned.length ? { mentioned } : {}),
  };
}
const log = "https://api-docs.deepseek.com/updates/";
export function official(html: string, lines: any[]) {
  const text = plaintext(html);
  const items: Story[] = [];
  for (const part of text.split(/Date:\s*(?=20\d\d-)/i).slice(1)) {
    const date = datesIn(part.slice(0, 10))[0];
    const title = part
      .slice(10, 160)
      .replace(/[\u200b\s]+/g, " ")
      .trim();
    const version = title.match(
      /deepseek[ -]v[\d.]+[ -](?:flash|pro)[ -]\d{4}\b/i,
    )?.[0];
    if (!date || !version) continue;
    const clean = (s: string) =>
      s
        .toLowerCase()
        .replace(/20\d\d(\d{4})\b/, "$1")
        .replace(/[^a-z0-9]/g, "");
    if (!lines.some((l) => clean(l.name).includes(clean(version)))) continue;
    if (items.some((s) => s.date === date && s.title === version + " Update"))
      continue;
    items.push({
      title: version + " Update",
      date,
      checked: true,
      official: true,
      mentioned: [date],
      url: log,
      host: "api-docs.deepseek.com",
    });
  }
  return items;
}
export async function collect(
  events: any,
  mid: string,
  preview: any,
  signal?: AbortSignal,
) {
  const rows = stories(events, mid),
    lines = preview?.daily?.lines || [];
  if (!rows.length) return rows;
  // Allow matching, dated articles extra time without holding the report for generic pages.
  const timeout = AbortSignal.timeout(preview?.market ? 6500 : 3600);
  const standard = AbortSignal.timeout(3600);
  const stop = signal ? AbortSignal.any([timeout, signal]) : timeout;
  const series = preview?.daily || preview?.market;
  const likely = new Set(
    series
      ? evidence(
          series.days || series.dates,
          (series.lines || []).map((l) => ({ l })),
          rows,
          !!preview.daily,
          false,
        ).sources.map((x) => x.s.url)
      : [],
  );
  const moves = new Set<string>(
    preview?.market
      ? evidence(
          series.dates,
          series.lines.map((l) => ({ l })),
          [],
          false,
          false,
        ).marks.map((m) => m.date)
      : [],
  );
  const linked = (s: Story) =>
    moves.has(s.date) || s.mentioned?.some((date) => moves.has(date));
  const priority = (s: Story) =>
    (linked(s) ? 12 : 0) +
    (likely.has(s.url) ? 10 : 0) +
    4 * trust(s.host) +
    (/earnings|quarterly results|guidance|8-k|liquidation|ETF|release|update|财报|发布|清算/i.test(
      s.title,
    )
      ? 2
      : 0) +
    Number(!!s.mentioned?.length);
  const todo = rows
    .filter((s) => allowed(s.url) && !statsPage(s.title))
    .sort((a, b) => priority(b) - priority(a))
    .slice(0, 10);
  const updates =
    rows.length && lines.some((l) => /deepseek/i.test(l.name))
      ? page(log, stop)
      : Promise.resolve("");
  let next = 0;
  async function worker() {
    while (next < todo.length && !stop.aborted) {
      const row = todo[next++];
      try {
        const deadline = linked(row) ? stop : AbortSignal.any([standard, stop]);
        if (!deadline.aborted)
          Object.assign(row, verified(row, await page(row.url, deadline)));
      } catch {}
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  const fromLog = official(await updates, lines);
  return [...fromLog, ...rows.filter((s) => s.url !== log || !fromLog.length)];
}
