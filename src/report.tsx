import { Explorer } from "./explorer.tsx";
import { words } from "./labels.ts";
import { LanguageMenu, localDate } from "./display.tsx";
import { dailyGrid } from "./turn.ts";
import { Dashboard } from "./board.tsx";
import { Live, liveData } from "./live.tsx";
import { useState, useEffect, useRef } from "react";
import { init, use } from "echarts/core";
import { LineChart, BarChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { accent, action, row, rule, hint } from "./inline.tsx";
use([
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  LineChart,
  BarChart,
  SVGRenderer,
]);
const colors = [
  "#159985",
  "#547de2",
  "#d99434",
  "#a170d6",
  "#db6274",
  "#42aabe",
];
function Plot({ plot, onError }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let chart;
    const draw = () => {
      if (!el.clientWidth) return;
      try {
        if (chart) {
          chart.resize();
          return;
        }
        chart = init(el, null, { renderer: "svg" });
        const many = plot.series.length > 1;
        const bars = plot.series[0].type === "bar";
        const long = plot.xAxis.data?.some((v) => String(v).length > 12);
        const ink = getComputedStyle(el).color;
        const label = {
          color: ink,
          opacity: 0.72,
          fontSize: 11,
          hideOverlap: true,
        };
        chart.setOption({
          animation: false,
          color: colors,
          useUTC: true,
          grid: {
            top: many ? 52 : 18,
            left: 9,
            right: 16,
            bottom: 10,
            containLabel: true,
          },
          legend: {
            show: many,
            type: "scroll",
            left: 0,
            right: 0,
            top: 4,
            itemWidth: 12,
            itemHeight: 8,
            textStyle: { color: ink, fontSize: 11 },
            pageTextStyle: { color: ink },
          },
          tooltip: {
            trigger: "axis",
            confine: true,
            renderMode: "richText",
            textStyle: { fontSize: 12 },
            axisPointer: { type: bars ? "shadow" : "line" },
          },
          xAxis: {
            ...plot.xAxis,
            name: "",
            axisLabel: {
              ...label,
              rotate: long ? 32 : 0,
              width: long ? 116 : undefined,
              overflow: "truncate",
              formatter:
                plot.xAxis.type === "time"
                  ? "{MM}-{dd}"
                  : long
                    ? (v: string) =>
                        v.length > 17 ? v.slice(0, 9) + "…" + v.slice(-7) : v
                    : undefined,
            },
            axisTick: { show: false },
            axisLine: { lineStyle: { color: "#8898ad55" } },
            splitLine: { show: false },
          },
          yAxis: {
            ...plot.yAxis,
            name: "",
            axisLabel: { ...label, showMinLabel: false, showMaxLabel: false },
            splitLine: { lineStyle: { color: "#8898ad30", type: "dashed" } },
          },
          series: plot.series.map((s) => ({
            ...s,
            showSymbol: s.data.length <= 10,
            symbol: "circle",
            symbolSize: 6,
            barMaxWidth: 38,
            itemStyle:
              s.type === "bar"
                ? { ...s.itemStyle, borderRadius: [4, 4, 0, 0] }
                : s.itemStyle,
            labelLayout: { hideOverlap: true },
            label: { position: "top", color: ink, fontSize: 10 },
            emphasis: { focus: "series" },
          })),
        });
      } catch {
        onError();
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    draw();
    return () => {
      observer.disconnect();
      chart?.dispose();
    };
  }, [plot]);
  return (
    <div
      role="img"
      aria-label={plot.title.text}
      ref={ref}
      style={{
        height: plot.series[0].type === "bar" ? 294 : 266,
        width: "100%",
      }}
    />
  );
}
function Figure({ image, t }) {
  const [failed, fail] = useState(false),
    [broken, hide] = useState(false);
  if (!image.plots?.length || failed)
    return broken || !image.src ? (
      <div style={hint}>{t("chart")}</div>
    ) : (
      <a href={image.src} target="_blank" rel="noreferrer">
        <img
          alt={image.alt}
          src={image.src}
          referrerPolicy="no-referrer"
          onError={() => hide(true)}
          style={{ width: "100%", display: "block" }}
        />
      </a>
    );
  return image.plots.map((plot, i) => (
    <div key={i}>
      <div
        style={{
          ...row,
          fontSize: 12,
          opacity: 0.78,
          gap: 6,
          margin: "12px 0 4px",
        }}
      >
        {[plot.yAxis.name, plot.xAxis.name].filter(Boolean).join(" · ")}
      </div>
      <Plot plot={plot} onError={() => fail(true)} />
    </div>
  ));
}
function Table({ grid, t, preview = false, title = "" }) {
  const [head, ...rows] = grid;
  const rank = /^(#|rank|名次|排名)$/i.test(head[0]);
  const name = rank ? 1 : 0;
  return (
    <div style={{ marginTop: preview ? 9 : 12 }}>
      <div
        tabIndex={0}
        style={{
          overflow: "auto",
          maxHeight: preview ? 260 : 378,
          border: rule,
          borderRadius: 10,
        }}
      >
        <table
          aria-label={title || t("details")}
          style={{
            borderSpacing: 0,
            borderCollapse: "separate",
            fontSize: 12,
            width: "100%",
            lineHeight: 1.45,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {grid.map((r, i) => {
            const Group = i ? "tbody" : "thead";
            return (
              <Group key={i}>
                <tr>
                  {head.map((h, j) => {
                    const Cell = i && j !== name ? "td" : "th";
                    const fixed = j === name;
                    const value = r[j] === 0 ? "0" : r[j] || "—";
                    const model =
                      i && fixed && /model|模型/i.test(h)
                        ? String(value).match(/^([^/]+)\/([^ ]+)(?:\s+(.+))?$/)
                        : null;
                    return (
                      <Cell
                        key={j}
                        scope={!i ? "col" : fixed ? "row" : undefined}
                        style={{
                          position: !i || fixed ? "sticky" : "static",
                          top: i ? undefined : 0,
                          left: fixed ? 0 : undefined,
                          zIndex: !i ? (fixed ? 3 : 2) : fixed ? 1 : 0,
                          background: !i
                            ? "light-dark(#eff5f5,#23303a)"
                            : fixed
                              ? "light-dark(#fafcfc,#202731)"
                              : i % 2
                                ? "transparent"
                                : "#879ca109",
                          padding: "8px 10px",
                          textAlign: j <= name ? "left" : "right",
                          fontWeight: !i || fixed ? 600 : 400,
                          borderBottom: i === rows.length ? 0 : rule,
                          whiteSpace: fixed || !i ? "normal" : "nowrap",
                          overflowWrap: "anywhere",
                          minWidth: model
                            ? "clamp(112px,25vw,205px)"
                            : !i
                              ? 52
                              : undefined,
                          maxWidth: fixed ? "clamp(125px,30vw,248px)" : 175,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                        title={String(value)}
                      >
                        {model ? (
                          <>
                            {model[2]}
                            <span
                              style={{
                                display: "block",
                                fontSize: 11,
                                opacity: 0.68,
                                fontWeight: 400,
                              }}
                            >
                              {[model[1], model[3]].filter(Boolean).join(" · ")}
                            </span>
                          </>
                        ) : (
                          value
                        )}
                      </Cell>
                    );
                  })}
                </tr>
              </Group>
            );
          })}
        </table>
      </div>
    </div>
  );
}

function datasets(parts, t, crypto) {
  const result = [];
  const seen = new Set();
  const add = (kind, grid, note = "") => {
    if (!grid?.length || grid.length < 2) return;
    const signature = JSON.stringify(grid);
    if (seen.has(signature)) return;
    seen.add(signature);
    const count = result.filter((x) => x.kind === kind).length;
    result.push({
      kind,
      key: kind + count,
      label: t(kind) + (count ? " · " + (count + 1) : ""),
      grid,
      note,
    });
  };
  for (const { summary, preview } of parts) {
    const live = liveData(preview || {}, t);
    const grid = [summary?.details, summary?.grid, live.rows].find(
      (g) =>
        g?.length > 1 &&
        !/^(audit|validation|checklist|审计|校验)/i.test(g[0][0]),
    );
    if (grid) {
      const head = grid[0];
      const timeline =
        head.filter((v) => /^(?:\d{4}-)?\d{2}-\d{2}$/.test(v)).length >= 2 ||
        /^(date|日期|交易日)$/i.test(head[0]);
      const rank = head.some((h) => /model|模型|排名|rank/i.test(h));
      add(
        timeline ? "dailyTab" : rank ? "ranksTab" : "overviewTab",
        grid === preview?.grid ? live.rows : grid,
      );
    }
    add("matrixTab", live.corr);
  }
  if (!result.some((x) => x.kind === "dailyTab")) {
    for (const { preview } of parts) {
      const rows = dailyGrid(preview);
      if (!rows.length) continue;
      rows[0][0] = t("dateTab");
      if (t.lang)
        for (const cells of rows.slice(1)) {
          cells[0] = localDate(t, cells[0]);
          for (let i = 1; i < cells.length; i++)
            if (/^[-+]?\d+(?:\.\d+)?$/.test(cells[i]))
              cells[i] = Number(cells[i]).toLocaleString(t.lang, {
                maximumFractionDigits: 10,
              });
        }
      add(
        "dailyTab",
        rows,
        preview.market
          ? t(crypto ? "closeTab" : "adjustedTab")
          : t(preview.unit === "requests" ? "requests" : "tokenCount"),
      );
    }
  }
  return result;
}
function label(image, t) {
  const title = image.plots?.[0]?.title.text || image.alt || "";
  for (const [re, key] of [
    [/drawdown|回撤/i, "drawdowns"],
    [/turnover|成交额/i, "volumes"],
    [/share|份额|占比/i, "shares"],
    [/daily.*token|每日.*用量/i, "dailyUsage"],
    [/indexed|adjusted close|相对走势|归一化/i, "prices"],
  ] as const)
    if (re.test(title)) return t(key);
  return title || t("chartLabel");
}
export function Report({
  question,
  inputActions,
  news,
  summary,
  terminal,
  supplements = [],
  crypto,
  preview,
  html,
  t,
  href,
  busy,
  offline,
  inlineProgress,
  connecting,
}: any) {
  const [day, focus] = useState("");
  const [selected, select] = useState(0);
  const [bad, fail] = useState("");
  const [choice, pick] = useState("");
  const board = html && html !== bad;
  if (busy && !board)
    return (
      <Live {...{ t, preview, connecting, offline, Table, inlineProgress }} />
    );
  if (preview?.ranking?.length && !preview.platformTotal) {
    preview = {
      ...preview,
      ranking: preview.ranking.map((x) => ({ ...x, share: null })),
      grid: preview.grid?.map((r, i) =>
        i ? r.map((v, j) => (j === 3 ? "" : v)) : r,
      ),
    };
  }
  if (preview?.ranking?.length)
    summary = { ...summary, details: undefined, grid: undefined };
  const parts = [{ summary, preview }, ...supplements];
  const charts = parts.flatMap((p) => p.summary?.charts || []);
  const index = charts[selected] ? selected : 0,
    image = charts[index];
  const labels = charts.map((c) => label(c, t));
  const tables = busy ? [] : datasets(parts, t, crypto);
  const atlas = !!preview?.daily?.lines?.length;
  const tabs = [
    ...(board ? [{ key: "board", label: t("boardTab") }] : []),
    ...(atlas ? [{ key: "atlas", label: t("chartsTab") }] : []),
    ...(image && !atlas ? [{ key: "charts", label: t("chartsTab") }] : []),
    ...tables,
  ];
  const active = tabs.find((x) => x.key === choice) ?? tabs[0];
  const table = tables.find((x) => x.key === active?.key);
  const title = image?.plots?.[0]?.title.text || image?.alt;

  return (
    <section
      style={{
        margin: "14px 0",
        fontSize: 14,
        lineHeight: 1.48,
        minWidth: 0,
        overflowWrap: "anywhere",
      }}
    >
      <div
        style={{
          float: "right",
          marginLeft: 6,
          position: "relative",
          zIndex: 1,
        }}
      >
        <LanguageMenu t={t} />
      </div>
      {terminal && active && !preview && summary?.lead && (
        <div style={{ marginBottom: 12 }}>{summary.lead}</div>
      )}
      {terminal && !atlas && preview?.grid?.length > 1 && (
        <div style={{ marginBottom: 12, lineHeight: 1.6 }}>
          {preview.ranking?.length ? (
            <strong>
              {preview.grid[1][1]} · {t("place")} {preview.grid[1][0]}
            </strong>
          ) : (
            <>
              <strong>{liveData(preview, t).rows[0]?.[1]}</strong>{" "}
              {liveData(preview, t)
                .rows.slice(1, 5)
                .map((r) => r[0] + " " + r[1])
                .join(" · ")}
            </>
          )}
        </div>
      )}
      {tabs.length > 1 && (
        <div
          role="group"
          aria-label={t("details")}
          style={{ ...row, gap: 4, borderBottom: rule, marginBottom: 12 }}
        >
          {tabs.map((x) => (
            <button
              type="button"
              key={x.key}
              aria-pressed={active === x}
              data-view={x.key}
              onClick={() => pick(x.key)}
              style={{
                ...action,
                padding: "8px 10px",
                color: active === x ? accent : "inherit",
                fontWeight: active === x ? 650 : 450,
                opacity: active === x ? 1 : 0.76,
                borderBottom:
                  active === x
                    ? "2px solid currentColor"
                    : "2px solid transparent",
              }}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}
      {board && (
        <div hidden={active?.key !== "board"}>
          <Dashboard html={html} t={t} busy={busy} onFail={() => fail(html)} />
        </div>
      )}
      {active?.key === "charts" && image && (
        <div
          style={{
            border: rule,
            borderRadius: 16,
            padding: "15px 16px 6px",
            background:
              "linear-gradient(155deg,#1599850d,transparent 42%),light-dark(#fff,#191e27)",
          }}
        >
          {charts.length > 1 && (
            <div style={{ ...row, gap: 4, marginBottom: 14 }}>
              {charts.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  data-mode={i}
                  aria-pressed={i === index}
                  title={c.plots?.[0]?.title.text || c.alt}
                  style={{
                    ...action,
                    fontSize: 12,
                    fontWeight: 600,
                    borderRadius: 8,
                    padding: "6px 10px",
                    maxWidth: "100%",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    color: i === index ? "white" : "inherit",
                    background: i === index ? "#117769" : "#8698ad15",
                  }}
                  onClick={() => select(i)}
                >
                  {labels[i]}
                  {labels.filter((v) => v === labels[i]).length > 1
                    ? " · " + (i + 1)
                    : ""}
                </button>
              ))}
            </div>
          )}
          {title && (
            <div
              style={{
                fontSize: 16,
                fontWeight: 620,
                lineHeight: 1.4,
                letterSpacing: "-.02em",
                marginBottom: 8,
              }}
            >
              {title}
            </div>
          )}
          <Figure key={index + ":" + image.src} image={image} t={t} />
        </div>
      )}
      {table && (
        <div key={table.key}>
          <div style={{ ...row, ...hint, justifyContent: "space-between" }}>
            <span>
              {[tabs.length === 1 ? table.label : "", table.note]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <span>
              {table.grid.length - 1} {t("rows")}
            </span>
          </div>
          <Table grid={table.grid} t={t} title={table.label} />
        </div>
      )}
      {!busy && (active?.key === "atlas" || !atlas) && (
        <Explorer
          question={question}
          plugin="Global LLM Usage Ranking"
          {...{ preview, t, news, day, focus, inputActions }}
        />
      )}
      {!active && summary?.lead && <div>{summary.lead}</div>}
      {busy && inlineProgress ? null : busy ? (
        <div role="status" style={{ ...hint, marginTop: 9 }}>
          {t(offline ? "reconnecting" : "updatingBoard")}
        </div>
      ) : (
        href && (
          <div style={{ ...row, marginTop: 12, justifyContent: "flex-end" }}>
            <a
              data-continue=""
              href={href}
              target="_blank"
              rel="noreferrer"
              style={{
                ...action,
                display: "inline-flex",
                gap: 9,
                color: accent,
                fontWeight: 600,
              }}
            >
              {news?.length
                ? words(t.lang).eventReport
                : preview?.daily
                  ? words(t.lang).usageReport
                  : preview?.market
                    ? words(t.lang).priceReport
                    : t("continueReport")}{" "}
              ↗
            </a>
          </div>
        )
      )}
    </section>
  );
}
