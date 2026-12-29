import { LanguageMenu, localDate } from "./display.tsx";
import { useState } from "react";
import { accent, action, hint, row, rule } from "./inline.tsx";

export function liveData(p: any, t) {
  const dates = p.market?.dates ?? p.daily?.days;
  const period =
    p.dates ||
    (dates?.length
      ? (t.lang ? localDate(t, dates[0]) : dates[0]) +
        " – " +
        (t.lang ? localDate(t, dates.at(-1)) : dates.at(-1))
      : "");
  const names = (p.market?.lines ?? p.daily?.lines ?? []).map((l) => l.name);
  const grid = p.grid || [];
  const labels = {
    Symbol: "symbol",
    Return: "gain",
    "Annualized volatility": "volatility",
    "Max drawdown": "loss",
    rank: "place",
    model: "model",
    tokens: "tokenCount",
    requests: "requests",
    share_pct: "portion",
    change_pct: "change",
  };
  const rows = grid.map((r, i) =>
    r.map((v, j) => {
      const k = grid[0][j];
      if (!i) return labels[k] ? t(labels[k]) : v;
      if (v === "" || v == null) return "—";
      if (k === "share_pct" || k === "change_pct")
        return (
          (k === "change_pct" && +v > 0 ? "+" : "") +
          (t.lang && Number.isFinite(+v)
            ? Number(v).toLocaleString(t.lang, { maximumFractionDigits: 10 })
            : v) +
          "%"
        );
      if ((k === "tokens" || k === "requests") && Number.isSafeInteger(+v))
        return Number(v).toLocaleString(t.lang || "en-US");
      return v;
    }),
  );
  const matrix = p.matrix;
  const corr = matrix
    ? [
        [t("symbol"), ...matrix.names],
        ...matrix.data.map((r, i) => [
          matrix.names[i],
          ...r.map((v) =>
            v.toLocaleString(t.lang || "en", {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            }),
          ),
        ]),
      ]
    : [];
  const stage =
    rows.length > 1 || corr.length
      ? "metricsReady"
      : dates?.length
        ? "sampleReady"
        : p.fileCount
          ? "filesFound"
          : "fetching";
  return { period, names, rows, corr, stage };
}
export function Live({
  preview = {},

  t,
  connecting,
  offline,
  inlineProgress = false,
  Table,
}) {
  const [expanded, more] = useState(false);
  const { period, names, rows, corr, stage } = liveData(preview, t);

  const table = rows.length ? rows : corr;
  const status = offline ? "reconnecting" : connecting ? "checking" : stage;
  const data = !!(table.length || names.length);
  return (
    <section
      data-live={status}
      style={{
        fontSize: 13,
        lineHeight: 1.5,
        padding: "12px 0",
        overflowWrap: "anywhere",
        minWidth: 0,
      }}
    >
      <style>{`@media(prefers-reduced-motion:no-preference){@keyframes dshPulse{50%{opacity:.42;box-shadow:0 0 0 5px #15998523}}@keyframes dshEnter{from{opacity:0;transform:translateY(3px)}}[data-live] .dsh-dot{animation:dshPulse 1.65s ease-in-out infinite}[data-live] .dsh-new{animation:dshEnter .26s ease-out}}`}</style>
      <div style={{ float: "right", marginLeft: 6 }}>
        <LanguageMenu t={t} />
      </div>
      {data && (
        <div className="dsh-new" key={stage}>
          <div style={{ ...row, gap: 8 }}>
            <strong style={{ fontSize: 14 }}>
              {t(
                rows.length
                  ? "early"
                  : corr.length
                    ? "correlation"
                    : "coverage",
              )}
            </strong>
            <span style={{ ...hint, fontVariantNumeric: "tabular-nums" }}>
              {period}
            </span>
          </div>
          {names.length > 0 && !table.length && (
            <div style={{ ...row, gap: 6, marginTop: 9 }}>
              {names.slice(0, expanded ? names.length : 5).map((n) => (
                <span
                  key={n}
                  style={{
                    color: accent,
                    background: "#15998512",
                    borderRadius: 6,
                    padding: "3px 8px",
                    maxWidth: "100%",
                    fontWeight: 550,
                  }}
                >
                  {n}
                </span>
              ))}
            </div>
          )}
          {table.length > 1 && (
            <Table grid={expanded ? table : table.slice(0, 4)} t={t} preview />
          )}
          {rows.length > 1 && corr.length > 1 && expanded && (
            <>
              <div style={{ fontWeight: 600, marginTop: 18 }}>
                {t("correlation")}
              </div>
              <Table grid={corr} preview t={t} />
            </>
          )}
        </div>
      )}
      <div style={{ ...row, gap: 10, marginTop: data ? 13 : 0 }}>
        {!inlineProgress && (
          <span
            role="status"
            style={{ ...row, gap: 9, color: accent, flexWrap: "nowrap" }}
          >
            <span
              aria-hidden="true"
              className="dsh-dot"
              style={{
                width: 7,
                height: 7,
                flexShrink: 0,
                borderRadius: 99,
                background: "#169984",
                marginLeft: 3,
              }}
            />
            {t(status)}
          </span>
        )}
        {table.length > 4 || (rows.length && corr.length > 1) ? (
          <button
            data-more=""
            style={{ ...action, color: accent, marginLeft: "auto" }}
            onClick={() => more(!expanded)}
          >
            {t(
              expanded
                ? "lessRows"
                : table.length > 4
                  ? "allRows"
                  : "correlation",
            ).replace("{n}", String(table.length - 1))}
          </button>
        ) : null}
      </div>
    </section>
  );
}
