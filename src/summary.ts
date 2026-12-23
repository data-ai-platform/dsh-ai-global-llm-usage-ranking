import { assemble } from "./usage-data.ts";
import { unified } from "unified";
import parse from "remark-parse";
import gfm from "remark-gfm";

const markdown = unified().use(parse).use(gfm);
const short = (s: string, max: number) =>
  s.length <= max
    ? s
    : s
        .slice(0, max - 1)
        .replace(/\s+\S*$/, "")
        .slice(0, max - 1) + "…";
function plain(n: any): string {
  if (
    ["html", "image", "imageReference", "code", "definition"].includes(n.type)
  )
    return "";
  return (n.value ?? n.children?.map(plain).join("") ?? "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s+/g, " ");
}
function safe(url: string) {
  try {
    const u = new URL(url);
    return (
      [
        "https://domery.ai",
        "https://dola-singapore-1258344701.cos.ap-singapore.myqcloud.com",
      ].includes(u.origin) &&
      !u.username &&
      !u.password &&
      /\.(png|jpe?g|webp)$/i.test(u.pathname)
    );
  } catch {
    return false;
  }
}
export function summarize(text: string) {
  let title = "",
    lead = "",
    grid: string[][] = [];
  let details: string[][] = [];
  let score = 0;
  const charts: { src: string; alt: string }[] = [];
  const clean = (s: string) => (/domm?ery/i.test(s) ? "" : s.trim());
  function visit(n: any) {
    if (n.type === "table") {
      const cells = n.children
        .slice(0, 51)
        .map((r) =>
          r.children.slice(0, 12).map((c) => short(plain(c).trim(), 160)),
        );
      const h = cells[0]?.join(" ") || "";
      const weight =
        (/model|symbol|ticker|rank|模型|排名|标的|币种/i.test(h) ? 100 : 0) +
        Math.min(cells.length, 10) +
        cells[0]?.length;
      if (
        cells.length > 1 &&
        weight > score &&
        !/domm?ery/i.test(JSON.stringify(cells))
      ) {
        details = cells;
        score = weight;
      }
    }
    const label = () => clean(plain(n));
    if (n.type === "heading" && n.depth === 1 && !title)
      title = short(label(), 100);
    if (n.type === "paragraph" && !lead) lead = short(label(), 320);
    if (
      n.type === "image" &&
      safe(n.url) &&
      charts.length < 8 &&
      !charts.some((c) => c.src === n.url)
    )
      charts.push({ src: n.url, alt: short(clean(n.alt || ""), 90) });
    if (n.type === "table" && !grid.length) {
      const lines = n.children
        .slice(0, 11)
        .map((row) =>
          row.children.slice(0, 8).map((c) => short(clean(plain(c)), 100)),
        );
      if (lines.length > 1) grid = lines;
    }
    n.children?.forEach(visit);
  }
  visit(markdown.parse(text));
  const [head, ...rows] = grid;
  const data = assemble([
    rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))),
  ]);
  return { title, lead, charts, details, grid, dates: data.dates ?? "", data };
}
