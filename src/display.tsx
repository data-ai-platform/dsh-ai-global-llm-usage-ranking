import { useState, useEffect } from "react";
import { autoLocale, locales, supported, type UiLocale } from "./ui-locale.ts";
import labels from "./ui-labels.json";
import en from "../locale/en.json";
import zh from "../locale/zh.json";

const event = "dsh-analysis-locale-changed";
const memory = new Map<string, string>();
export function chatKey(s: any) {
  const primary =
    s?.sessionId ??
    s?.session?.id ??
    s?.chatId ??
    s?.conversationId ??
    s?.timeline?.sessionId;
  if (typeof primary === "string" && primary) return primary;
  // The first user message stays stable when another turn is appended.
  const first = s?.timeline?.turnOrder?.[0];
  if (first != null)
    for (const key of s.locations.getTurn(first)) {
      const node = s.nodes.get(key);
      if (!node) continue;
      const id = node.data?.message?.id ?? node.data?.root?.id ?? node.data?.id;
      if (typeof id === "string" && id.length >= 12) return id;
    }
  return "";
}
const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
};
export function translator(lang: UiLocale) {
  const messages =
    lang === "en" ? en.messages : lang === "zh" ? zh.messages : labels[lang];
  return Object.assign(
    (key: string) =>
      key === "language"
        ? lang
        : (messages[key] ?? en.messages[key] ?? en.messages.error),
    { lang },
  );
}
export function useDisplay(meta: any, scope: string) {
  const anchor = scope || meta?.ticket || meta?.id || meta?.mid;
  const key = anchor
    ? "dsh.analysis.display.v1." + encodeURIComponent(anchor)
    : "";
  const [override, setOverride] = useState(() => ({
    key,
    value: key ? read(key) : "",
  }));
  useEffect(() => {
    if (!key || typeof window === "undefined") return;
    const sync = () => setOverride({ key, value: read(key) });
    sync();
    window.addEventListener(event, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(event, sync);
      window.removeEventListener("storage", sync);
    };
  }, [key]);
  const value = override.key === key ? override.value : key ? read(key) : "";
  const lang = supported(value) ? value : autoLocale(meta);
  const select = (next: string) => {
    if (next && !supported(next)) return;
    setOverride({ key, value: next });
    if (!key) return;
    if (next) memory.set(key, next);
    else memory.delete(key);
    try {
      if (next) localStorage.setItem(key, next);
      else localStorage.removeItem(key);
    } catch {}
    window.dispatchEvent(new Event(event));
  };
  return Object.assign(translator(lang), {
    select,
    choice: supported(value) ? value : "",
  });
}
export function LanguageMenu({ t }) {
  if (!t?.select) return null;
  const label = t("display") + " · " + locales[t.lang];
  return (
    <label
      data-display-language={t.lang}
      title={label}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 30,
        height: 30,
        borderRadius: 8,
        color: "inherit",
        background: "color-mix(in srgb,currentColor 5%, transparent)",
        verticalAlign: "middle",
        flexShrink: 0,
      }}
    >
      <svg
        width="17"
        height="17"
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <circle cx="12" cy="12" r="9.5" />
        <ellipse cx="12" cy="12" rx="4.4" ry="9.5" />
        <path d="M2.5 12h19" />
      </svg>
      <select
        aria-label={label}
        title={label}
        value={t.choice}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => t.select(e.target.value)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0,
          cursor: "pointer",
        }}
        onFocus={(e) =>
          (e.currentTarget.parentElement.style.outline = "2px solid #169984")
        }
        onBlur={(e) => (e.currentTarget.parentElement.style.outline = "")}
      >
        <option value="">{t("follow")}</option>
        {Object.entries(locales).map(([id, name]) => (
          <option key={id} lang={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function localDate(t, v) {
  const d =
    typeof v === "number"
      ? new Date(v)
      : /^\d{4}-\d{2}-\d{2}$/.test(v)
        ? new Date(v + "T00:00:00Z")
        : null;
  if (!d || !Number.isFinite(d.getTime())) return v;
  return new Intl.DateTimeFormat(t.lang || "en", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  }).format(d);
}
