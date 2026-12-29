import { strong, coverageText } from "./relevance.ts";
import { hint, row, action, rule } from "./inline.tsx";
import { words } from "./labels.ts";
import { terms, contextLabel } from "./terms.ts";
import { eventsText } from "./event-labels.ts";
import { topicText } from "./event-labels.ts";
import { sourceKind, coverageGroups, topicIndex } from "./chronology.ts";
export function Detail({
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
  milestones,
  label,
  reset,
  dayTools,
  filter = 0,
  setFilter,
}) {
  const topics = topicText(t.lang);
  const txt = terms(t.lang),
    e = eventsText(t.lang),
    w = words(t.lang);
  const i = dates.indexOf(day),
    pinned = i >= first;
  const info = milestones.filter((m) => m.i === i);
  const title = (m) =>
    ({ first: txt[3], lead: e[5], peak: e[6], review: txt[5] })[m.kind];

  const list = traces
    .filter((o) => Number.isFinite(o.l.values?.[i]))
    .sort((a, b) => b.l.values[i] - a.l.values[i]);
  const relevant = ({ s, m }) =>
    filter === 2
      ? s.checked && s.date === day
      : filter === 1
        ? m?.date === day
        : (s.checked && s.date === day) || m?.date === day;
  const [missing, backgroundLabel] = coverageText(t.lang);
  const picked = model
    ? [...sources].sort(
        (a, b) =>
          Number(!!b.s.official) - Number(!!a.s.official) ||
          a.s.date.localeCompare(b.s.date),
      )
    : sources.filter((x) =>
        pinned ? relevant(x) && (filter === 2 || strong(x)) : strong(x),
      );
  const visibleGroups = coverageGroups(picked, model);
  const groups = model
    ? visibleGroups.filter((g) => g.some(strong))
    : visibleGroups;
  const shown = new Set(groups.flat());
  const featured =
    !model && pinned && groups[0]?.[0]?.m ? groups.shift() : null;
  const others = sources.filter((o) => !shown.has(o));
  const link = ({ s, m, type, subject }) => {
    const kind = sourceKind(s);
    const tag =
      kind === "official"
        ? e[3]
        : kind === "opinion"
          ? e[4]
          : type === 0
            ? s.checked
              ? txt[4]
              : topics[7]
            : type === 1
              ? txt[5]
              : contextLabel(t.lang);
    const target = m?.date;
    return (
      <div
        key={s.url}
        data-source-kind={kind}
        data-matched={relevant({ s, m }) || undefined}
        style={{
          borderLeft:
            "2px solid " +
            (kind === "official"
              ? "#856bdc"
              : type === 0
                ? "#229f94"
                : "#99a6b754"),
          padding: "10px 12px",
          borderRadius: "0 9px 9px 0",
          background:
            model && relevant({ s, m })
              ? "#8064f615"
              : "light-dark(#f6f8fb,#ffffff08)",
          margin: "6px 0",
          overflowWrap: "anywhere",
        }}
      >
        <div style={{ ...row, ...hint, gap: 7 }}>
          <b
            style={{
              color: model
                ? "light-dark(#6746b3,#c7bbff)"
                : "light-dark(#007970,#6cdbca)",
            }}
          >
            {tag}
            {topicIndex(s.title) ? " · " + topics[topicIndex(s.title)] : ""}
          </b>
          {s.host} · {s.checked ? w.published : e[2]} {s.date}
          {s.modified && (
            <span>
              {e[8]} {s.modified}
            </span>
          )}
          {target &&
            dates.indexOf(target) >= first &&
            (target !== day || target !== s.date) && (
              <button
                type="button"
                data-jump={target}
                style={{
                  ...action,
                  fontSize: 12,
                  padding: "2px 6px",
                  borderRadius: 5,
                  background: "#8998ac1a",
                  fontWeight: 600,
                }}
                onClick={(ev) => {
                  const chart =
                    ev.currentTarget
                      .closest("[data-quotes]")
                      ?.querySelector("[data-kline]") ||
                    ev.currentTarget
                      .closest("[data-explorer]")
                      ?.querySelector("[data-range]");
                  reset();
                  setFilter?.(0);
                  focus(target);
                  requestAnimationFrame(() =>
                    chart?.scrollIntoView({
                      block: "nearest",
                      behavior: "instant",
                    }),
                  );
                }}
              >
                {model ? e[10] : e[0]} {target} ↑
              </button>
            )}
        </div>
        <a
          style={{
            fontSize: 13,
            color: "inherit",
            textDecoration: "none",
            fontWeight: 550,
            lineHeight: 1.55,
          }}
          target="_blank"
          rel="noopener noreferrer"
          href={s.url}
        >
          {s.title} ↗
        </a>
        {s.indexed && s.date !== s.indexed && (
          <details style={hint}>
            <summary style={{ cursor: "pointer" }}>
              {e[2]} · {s.indexed}
            </summary>
            {w.published} {s.date} · {s.host}
          </details>
        )}
      </div>
    );
  };
  const groupView = ([primary, ...more]) => (
    <div key={primary.s.url} data-coverage="">
      {link(primary)}
      {more.length > 0 && (
        <details
          key={day}
          open={
            model && pinned && more.some((x) => x.s.checked && x.s.date === day)
          }
        >
          <summary
            style={{ ...hint, cursor: "pointer", padding: "3px 12px 7px" }}
          >
            {topics[6]} · {e[14]} +{more.length}
          </summary>
          {more.map(link)}
        </details>
      )}
    </div>
  );
  return (
    <>
      {model && (
        <div data-milestones="" style={{ ...row, margin: "6px 0", gap: 5 }}>
          {milestones.map((m) => (
            <button
              type="button"
              key={m.kind + m.i}
              title={m.l.name}
              data-event={m.date}
              aria-pressed={day === m.date}
              onClick={() => {
                reset();
                focus(m.date);
              }}
              style={{
                ...action,
                border: rule,
                borderRadius: 18,
                padding: "5px 9px",
                fontSize: 12,
                background: day === m.date ? "#6549bc" : "#826afa0c",
                color: day === m.date ? "white" : "inherit",
                fontWeight: day === m.date ? 650 : 450,
              }}
            >
              {m.date.slice(5)} · {title(m)}
            </button>
          ))}
        </div>
      )}
      {pinned && (
        <div
          data-locked={day}
          style={{
            padding: "8px 11px",
            margin: "3px 0 8px",
            borderRadius: 10,
            background: model ? "#8161da12" : "#258b9510",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <div style={{ ...row, justifyContent: "space-between" }}>
            <b>
              {day} · {model ? e[10] : filter === 2 ? e[1] : txt[10]}
            </b>
            {dayTools}
            {model && (
              <div style={row}>
                {[-1, 1].map((dir) => (
                  <button
                    type="button"
                    key={dir}
                    disabled={i + dir < first || i + dir >= dates.length}
                    style={action}
                    onClick={() => focus(dates[i + dir])}
                  >
                    {dir < 0 ? "←" : "→"}
                  </button>
                ))}
              </div>
            )}
          </div>
          {model ? (
            <>
              <div
                data-daily-bars=""
                style={{ display: "grid", gap: 6, margin: "10px 0" }}
              >
                {list.map((o) => (
                  <div
                    key={o.k}
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "minmax(0, 1fr) minmax(40px, 2fr) minmax(0,1fr)",
                      gap: 10,
                      alignItems: "center",
                      fontSize: 13,
                    }}
                  >
                    <span
                      title={o.l.name}
                      style={{
                        overflow: "hidden",
                        whiteSpace: "nowrap",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {label(o.l)}
                    </span>
                    <div
                      style={{
                        height: 8,
                        background: "#8a83ac20",
                        borderRadius: 5,
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width:
                            (100 * o.l.values[i]) /
                              Math.max(1, list[0].l.values[i]) +
                            "%",
                          background: o.color,
                          borderRadius: 5,
                        }}
                      />
                    </div>
                    <b style={{ textAlign: "right" }}>
                      {format(o.l.values[i])}
                    </b>
                  </div>
                ))}
              </div>
              {list.length >= 2 &&
                list[0].l.values[i] > list[1].l.values[i] && (
                  <small style={hint}>
                    {info.some((m) => m.kind === "lead") ? e[5] : e[13]} ·{" "}
                    {label(list[0].l)} 　+
                    {format(list[0].l.values[i] - list[1].l.values[i])} vs{" "}
                    {label(list[1].l)}
                  </small>
                )}
              {info
                .filter((m) => m.kind !== "lead")
                .map((m) => (
                  <div key={m.kind} style={{ fontWeight: 600, marginTop: 6 }}>
                    {label(m.l)} · {title(m)}
                  </div>
                ))}
              {info.some((m) => m.kind === "first") && (
                <small style={hint}>{e[11]}</small>
              )}
            </>
          ) : (
            traces.map((o) => (
              <div key={o.k} style={{ ...row, marginTop: 4 }}>
                <strong>{label(o.l)}</strong>
                {i > 0 && o.l.close[i - 1] > 0 && (
                  <span>{format(o.l.close[i - 1])} → </span>
                )}
                <strong>{format(o.l.close[i])}</strong>
                {i > 0 &&
                  o.l.close[i - 1] > 0 &&
                  (o.l.close[i] / o.l.close[i - 1] - 1).toLocaleString(t.lang, {
                    style: "percent",
                    signDisplay: "exceptZero",
                    maximumFractionDigits: 2,
                  })}
              </div>
            ))
          )}
        </div>
      )}
      {featured && <div data-featured="">{groupView(featured)}</div>}
      {sources.length > 0 && (
        <section
          data-evidence=""
          style={{
            borderTop: featured ? "none" : rule,
            paddingTop: featured ? 0 : 9,
          }}
        >
          {(!featured || groups.length > 0) && (
            <b>
              {model ? e[7] : w.related}
              {groups.length ? " · " + groups.length : ""}
            </b>
          )}
          {groups.slice(0, 3).map(groupView)}
          {!shown.size && (
            <div data-no-match="" style={{ ...hint, padding: "8px 0" }}>
              {missing}
            </div>
          )}
          {groups.length > 3 && (
            <details>
              <summary style={{ ...hint, cursor: "pointer" }}>
                {w.related} +{groups.length - 3}
              </summary>
              {groups.slice(3).map(groupView)}
            </details>
          )}
          {others.length > 0 && (
            <details key={day}>
              <summary style={{ ...hint, cursor: "pointer" }}>
                {pinned ? e[14] : backgroundLabel} · {others.length}
              </summary>
              {coverageGroups(others, model).map(groupView)}
            </details>
          )}
          <div style={{ ...hint, marginTop: 9 }}>{e[15]}</div>
        </section>
      )}
      {news && !sources.length && <div style={hint}>{missing}</div>}
    </>
  );
}
