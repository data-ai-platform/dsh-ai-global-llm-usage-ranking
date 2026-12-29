import { Detail } from "./panel.tsx";
import { milestones } from "./milestones.ts";
import { eventsText, flowText } from "./event-labels.ts";
import { contextLabel } from "./terms.ts";
import { evidence } from "./signals.ts";
import { useState, useRef, useEffect } from "react";
import { action, row, accent, hint, rule } from "./inline.tsx";
import { measure } from "./context.ts";
import { signals, consistent, incomplete } from "./signals.ts";
import { words } from "./labels.ts";
import { terms } from "./terms.ts";

const colors = [
  "#207b91",
  "#8064df",
  "#ed9144",
  "#459cdf",
  "#dc6799",
  "#65a354",
  "#af70bb",
  "#b0993b",
  "#767db4",
  "#c15959",
];
export function Explorer(props: any) {
  const {
    preview: p,
    t,
    news,
    day,
    focus,
    plugin,
    inputActions,
    question = "",
    crypto = false,
    windowSize = 0,
    activeName,
  } = props;
  const [solo, pick] = useState(-1),
    [mode, setMode] = useState(0),
    [period, zoom] = useState(0),
    [span, select] = useState<number[]>(),
    [cursor, hover] = useState(-1),
    [notice, tell] = useState(""),
    [wide, expand] = useState(false);
  const embedded = !!props.embedded;
  useEffect(() => {
    if (embedded) {
      select(props.selection);
      tell("");
    }
  }, [props.selection, embedded]);
  const origin = useRef<number | null>(null),
    modal = useRef<HTMLDialogElement>(null);
  const data = p?.daily || p?.market,
    model = !!p?.daily;
  const w = words(t.lang),
    txt = terms(t.lang);
  const reset = () => {
    props.clear?.();
    select(undefined);
    tell("");
    focus("");
    hover(-1);
  };
  useEffect(() => {
    if (day) {
      select(undefined);
      tell("");
    }
  }, [day]);
  useEffect(() => {
    select(undefined);
    hover(-1);
    tell("");
  }, [windowSize, activeName, period, mode, solo]);
  if (!data?.lines?.length)
    return news ? (
      <div style={hint}>
        {incomplete(p, question, crypto) ? txt[7] : w.empty}
      </div>
    ) : null;
  const dates: string[] = data.days || data.dates,
    n = dates.length;
  if (n < 2) return null;
  const lines = data.lines;
  const idx = model
    ? lines[solo]
      ? solo
      : -1
    : Math.max(
        0,
        lines.findIndex((l) => l.name === activeName),
      );
  const first = Math.max(0, n - (model ? period || n : windowSize || n));
  const selected = lines[idx] || lines[0];
  const take =
    selected.volume &&
    selected.candles?.every((c, i) => c[4] != null && selected.volume[i] > 0);
  const isGood = (l) => !model || consistent(p, l);
  const options = model
    ? lines.length > 1 &&
      lines.every(isGood) &&
      (!p.ranking || p.ranking.length === lines.length)
      ? [0, 1, 2]
      : [0, 1]
    : [0, ...(selected.volume ? [1] : []), ...(take ? [2] : [])];
  const metric = options.includes(mode) ? mode : 0;
  const format = (v) =>
    v == null
      ? "—"
      : v.toLocaleString(t.lang, {
          notation: Math.abs(v) >= 100000 ? "compact" : "standard",
          maximumFractionDigits: Math.abs(v) < 1 ? 6 : 2,
        });
  const pct = (v) =>
    v == null
      ? "—"
      : v.toLocaleString(t.lang, {
          style: "percent",
          maximumFractionDigits: 2,
        });
  const sameFamily =
    model &&
    lines.length > 1 &&
    lines.every(
      (o) =>
        /[-_]20\d{6}$/.test(o.name) &&
        o.name.slice(0, -8) === lines[0].name.slice(0, -8),
    );
  const short = (l) =>
    sameFamily
      ? l.name
          .slice(0, -9)
          .split(/[-_/]/)
          .at(-1)
          .replace(/^./, (c) => c.toUpperCase()) +
        " " +
        l.name.slice(-4)
      : l.name
          .split("/")
          .at(-1)
          .replace(/[-_](20\d{2})(\d{4})\b/, "-$2");
  const label = (l) =>
    lines.some((other) => other !== l && short(other) === short(l))
      ? l.name
      : short(l);
  const ink = model ? "light-dark(#634ade,#b2a6ff)" : accent;
  const button = (text, fn, on = false, key = text) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      style={{
        ...action,
        padding: "5px 9px",
        fontSize: 12,
        color: on ? ink : "inherit",
        borderRadius: 6,
        background: on ? (model ? "#826afa1c" : "#0ba98915") : "transparent",
        fontWeight: on ? 620 : 450,
      }}
      onClick={fn}
    >
      {text}
    </button>
  );
  const gap =
    incomplete(p, question, crypto) ||
    (!model && lines.some((l) => !l.candles || (crypto && !l.volume))) ||
    lines.some((l) => !isGood(l)) ||
    (model && p.ranking && p.ranking.length !== lines.length);
  const total = (vs) => vs.reduce((a, b) => a + (b ?? 0), 0);
  const traces = lines
    .map((l, k) => {
      let sum = 0;
      const values = (l.values || l.close).map((v, i) => {
        if (!model)
          return metric === 2 && l === selected
            ? l.candles[i][4] / l.volume[i]
            : metric === 1
              ? l.volume?.[i]
              : v;
        if (i < first || v == null) return null;
        sum += v;
        const denom = metric === 2 ? total(lines.map((x) => x.values[i])) : 0;
        return metric === 2
          ? denom
            ? v / denom
            : null
          : metric === 1
            ? sum
            : v;
      });
      return {
        l,
        k,
        values,
        color: model
          ? colors[k % colors.length]
          : crypto
            ? "#de942d"
            : "#139a8c",
      };
    })
    .filter((o) => (model || idx < 0 || idx === o.k) && isGood(o.l));
  const { marks, sources } = evidence(
    dates,
    traces,
    news,
    model,
    crypto,
    first,
  );
  const steps = model ? milestones(dates, traces, first, sources) : [];
  const all = traces
    .flatMap((o) => o.values.slice(first))
    .filter(Number.isFinite);
  const min = model ? 0 : Math.min(...all),
    max = Math.max(...all);
  const x = (i) => 12 + ((i - first) * 519) / Math.max(1, n - first - 1),
    y = (v) => 178 - ((v - min) * 157) / (max - min || 1);
  const pos = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (
      first +
      Math.round(
        Math.min(
          1,
          Math.max(0, (((e.clientX - r.left) / r.width) * 610 - 12) / 519),
        ) *
          (n - first - 1),
      )
    );
  };
  const [a, b] =
    span && span[0] >= first && span[1] < n ? span : [first, n - 1];
  const current = cursor >= first && cursor < n ? cursor : dates.indexOf(day);
  const unit = model
    ? t(p.unit === "requests" ? "requests" : "tokenCount")
    : txt[10 + metric];
  const fmt = (v) => (metric === 2 ? pct(v) : format(v));
  const ask = () => {
    const draft = [
      plugin,
      day ? flowText(t.lang)[0] : w.ask,
      traces
        .filter((o) => !model || solo < 0 || solo === o.k)
        .map((o) => o.l.name)
        .join(", "),
      day || dates[a] + " – " + dates[b],
      model ? unit + " · " + txt[metric] : unit,
      news ? w.related : "",
    ]
      .filter(Boolean)
      .join(" · ");
    try {
      if (inputActions?.insertText(draft, inputActions.captureInsertion())) {
        tell(w.added);
        return;
      }
    } catch {}
    tell(draft);
  };
  const tools = { ...row, gap: 4 };
  const body = (
    <section
      data-explorer=""
      style={{
        fontVariantNumeric: "tabular-nums",
        fontSize: 13,
        clear: "both",
        marginTop: 10,
      }}
    >
      {model && (
        <>
          <div
            style={{
              ...row,
              justifyContent: "space-between",
              marginBottom: 10,
            }}
          >
            <strong style={{ fontSize: 17, color: ink }}>
              {sameFamily
                ? lines[0].name.split("/").at(-1).slice(0, -9)
                : txt[13]}
            </strong>
            <small>
              {dates[0]} – {dates.at(-1)} · {unit}
            </small>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(min(154px,100%),1fr))",
              gap: 7,
            }}
          >
            {lines.map((l, k) => {
              const r = p.ranking?.find((x) => x.model === l.name);
              const v = r?.usage ?? total(l.values);
              return (
                <button
                  data-model={k}
                  key={l.name}
                  type="button"
                  aria-pressed={k === solo}
                  title={l.name}
                  style={{
                    ...action,
                    minWidth: 0,
                    textAlign: "left",
                    padding: 11,
                    borderRadius: 12,
                    border: k === solo ? "1px solid " + colors[k] : rule,
                    background: k === solo ? "#8975fa1a" : "#847bef0b",
                  }}
                  onClick={() => {
                    reset();
                    pick(k === solo ? -1 : k);
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 570,
                      overflowWrap: "anywhere",
                    }}
                  >
                    <span style={{ color: colors[k] }}>● </span>
                    {r ? "#" + r.rank + " " : ""}
                    {label(l)}
                  </div>
                  <strong
                    style={{ display: "block", fontSize: 21, margin: "5px 0" }}
                  >
                    {format(v)}
                  </strong>
                  {r?.share != null && (
                    <>
                      <small>
                        {txt[8]}　{pct(r.share / 100)}
                      </small>
                      <div
                        style={{
                          height: 3,
                          background: "#9494aa24",
                          margin: "6px 0",
                        }}
                      >
                        <div
                          style={{
                            height: 3,
                            width: r.share + "%",
                            background: colors[k],
                          }}
                        />
                      </div>
                    </>
                  )}
                  <small style={hint}>
                    {txt[9]}　{l.values.filter(Number.isFinite).length}/{n}
                  </small>
                </button>
              );
            })}
          </div>
        </>
      )}
      {gap && (
        <div
          role="status"
          style={{
            padding: 9,
            background: "#e6a81a19",
            marginTop: 8,
            borderRadius: 8,
          }}
        >
          {txt[7]} · {n}
        </div>
      )}
      {!!all.length && (
        <>
          {!embedded && (
            <>
              {" "}
              <div
                style={{
                  ...tools,
                  margin: "10px 0",
                  justifyContent: "space-between",
                }}
              >
                <div style={tools}>
                  {options.map((j) =>
                    button(
                      txt[(model ? 0 : 10) + j],
                      () => {
                        reset();
                        setMode(j);
                      },
                      j === metric,
                    ),
                  )}
                </div>
                <div style={tools}>
                  {model &&
                    [7, 14, 30]
                      .filter((j) => j < n)
                      .concat(0)
                      .map((j) =>
                        button(
                          j ? j + "D" : w.all,
                          () => {
                            reset();
                            zoom(j);
                          },
                          period === j,
                          j,
                        ),
                      )}
                  <span title={w.range} style={{ ...hint, fontSize: 11 }}>
                    {w.range}
                  </span>
                  {button(wide ? "↙" : "↗", () => {
                    if (wide) modal.current.close();
                    else {
                      expand(true);
                      modal.current.showModal();
                    }
                  })}
                </div>
              </div>
              <div style={{ ...row, minHeight: 20, fontSize: 12 }}>
                {current >= first && dates[current]}
                {traces.map((o) => (
                  <span key={o.k}>
                    <b style={{ color: o.color }}>● </b>
                    {label(o.l)}{" "}
                    {current >= first ? fmt(o.values[current]) : ""}
                  </span>
                ))}
              </div>
              <svg
                data-range=""
                tabIndex={0}
                aria-label={eventsText(t.lang)[9]}
                onKeyDown={(e) => {
                  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                    e.preventDefault();
                    reset();
                    focus(
                      dates[
                        Math.min(
                          n - 1,
                          Math.max(
                            first,
                            (dates.indexOf(day) < first
                              ? first
                              : dates.indexOf(day)) +
                              (e.key === "ArrowRight" ? 1 : -1),
                          ),
                        )
                      ],
                    );
                  }
                }}
                viewBox="0 0 610 230"
                style={{
                  display: "block",
                  width: "100%",
                  cursor: "crosshair",
                  touchAction: "pan-y",
                  userSelect: "none",
                }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  reset();
                  origin.current = pos(e);
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  const i = pos(e);
                  hover(i);
                  const j = origin.current;
                  if (j != null) select([Math.min(i, j), Math.max(i, j)]);
                }}
                onPointerUp={(e) => {
                  const j = origin.current;
                  if (j != null) {
                    const i = pos(e);
                    if (i === j) {
                      select(undefined);
                      focus(dates[i]);
                    } else {
                      focus("");
                      select([Math.min(i, j), Math.max(i, j)]);
                    }
                  }
                  origin.current = null;
                }}
                onPointerCancel={() => {
                  origin.current = null;
                  select(undefined);
                }}
                onPointerLeave={() => hover(-1)}
              >
                {model &&
                  steps.length > 1 &&
                  steps.some((s) => s.kind === "first") && (
                    <rect
                      x={x(steps[0].i)}
                      width={Math.max(
                        0,
                        x(
                          steps.find((s) => s.kind === "peak")?.i ?? steps[0].i,
                        ) - x(steps[0].i),
                      )}
                      y="7"
                      height="177"
                      fill="#8151ed10"
                    />
                  )}
                {[0, 0.5, 1].map((j) => (
                  <g key={j}>
                    <path
                      d={"M12 " + y(min + j * (max - min)) + "h519"}
                      stroke="#8995aa38"
                    />
                    <text
                      x="539"
                      y={y(min + j * (max - min)) + 4}
                      fill="currentColor"
                      fontSize="12"
                    >
                      {fmt(min + j * (max - min))}
                    </text>
                  </g>
                ))}
                {span && (
                  <rect
                    x={x(a)}
                    y="7"
                    width={Math.max(2, x(b) - x(a))}
                    height="177"
                    fill="#8064f622"
                  />
                )}
                {traces.map((o) => (
                  <g
                    key={o.k}
                    opacity={model && solo >= 0 && solo !== o.k ? 0.2 : 1}
                  >
                    <path
                      stroke={o.color}
                      fill="none"
                      strokeWidth={model && solo === o.k ? 3.4 : 2.6}
                      d={o.values
                        .map((v, i) =>
                          i < first || v == null
                            ? ""
                            : (i > first && o.values[i - 1] != null
                                ? "L"
                                : "M") +
                              x(i) +
                              " " +
                              y(v),
                        )
                        .join(" ")}
                    />
                    {o.values.map((v, i) =>
                      i >= first &&
                      v != null &&
                      (i === current ||
                        (o.values[i - 1] == null &&
                          o.values[i + 1] == null)) ? (
                        <circle
                          key={i}
                          cx={x(i)}
                          cy={y(v)}
                          r="4"
                          fill={o.color}
                        />
                      ) : null,
                    )}
                  </g>
                ))}
                {current >= first && (
                  <path
                    d={"M" + x(current) + " 7v177"}
                    stroke="currentColor"
                    opacity=".38"
                    strokeDasharray="3 3"
                  />
                )}
                {Array.from(
                  new Set(
                    [0, 0.25, 0.5, 0.75, 1].map(
                      (v) => first + Math.round(v * (n - first - 1)),
                    ),
                  ),
                ).map((i) => (
                  <text
                    key={i}
                    x={Math.max(24, x(i))}
                    y="228"
                    fill="currentColor"
                    textAnchor="middle"
                    fontSize="12"
                  >
                    {dates[i].slice(5)}
                  </text>
                ))}
                {(model ? steps : marks).map((m, j) => (
                  <g
                    key={j}
                    data-chart-event={m.date}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      reset();
                      focus(m.date);
                    }}
                  >
                    <path
                      d={"M" + x(m.i) + " 8V199"}
                      stroke={m.color}
                      opacity=".42"
                      strokeDasharray="3 4"
                    />
                    <circle
                      cx={x(m.i)}
                      cy={199}
                      r={day === m.date ? 6 : 4.5}
                      fill={m.color}
                    />
                    <circle cx={x(m.i)} cy={199} r={9} fill="transparent" />
                  </g>
                ))}
              </svg>
            </>
          )}{" "}
          {span && (
            <div
              data-selection=""
              style={{ background: "#8697aa10", borderRadius: 9, padding: 10 }}
            >
              <strong>
                {dates[a]} – {dates[b]}
              </strong>
              {traces.map(({ l }) => {
                const s = measure(l.values || l.close, a, b);
                const vals = (l.values || l.close)
                  .slice(a, b + 1)
                  .filter(Number.isFinite);
                const volumes = (
                  l.volume || l.candles?.map((c) => c[3])
                )?.slice(a, b + 1);
                return (
                  <div key={l.name} style={row}>
                    <b>{label(l)}</b>
                    {model ? (
                      <span>
                        {format(vals.length ? total(vals) : null)} ·{" "}
                        {vals.length}/{b - a + 1}
                      </span>
                    ) : (
                      <>
                        <span>
                          {w.change} {pct(s?.change)}
                        </span>
                        <span>
                          {w.drawdown} {pct(s?.dd)}
                        </span>
                        {volumes && (
                          <span>
                            {l.volume ? t("turnover") : t("volume")}{" "}
                            {format(total(volumes))}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {span && !day && (
            <div style={tools}>
              {button(w.ask, ask, true)}
              {button(w.reset, reset)}
              <span style={hint}>{notice}</span>
            </div>
          )}
          <Detail
            {...{
              t,
              model,
              sources,
              dates,
              traces,
              first,
              day,
              focus,
              format,
              unit,
              marks,
              news,
              label,
              reset,
            }}
            dayTools={
              day ? (
                <div style={tools}>
                  {button(flowText(t.lang)[0], ask, true)}
                  {button(w.reset, reset)}
                  {notice && <small style={hint}>{notice}</small>}
                </div>
              ) : null
            }
            milestones={steps}
            filter={props.filter}
            setFilter={props.setFilter}
          />
        </>
      )}
    </section>
  );
  return (
    <>
      {!wide && body}
      <dialog
        ref={modal}
        onClose={() => expand(false)}
        style={{
          margin: "auto",
          width: "min(1050px,91vw)",
          maxHeight: "88vh",
          border: rule,
          borderRadius: 15,
          color: "CanvasText",
          background: "Canvas",
          overflow: "auto",
        }}
      >
        {wide && body}
      </dialog>
    </>
  );
}
