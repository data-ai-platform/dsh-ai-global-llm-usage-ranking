import { groupResults } from "./turn.ts";
import { language } from "./language.ts";
import { Report } from "./report.tsx";

import { useState, useEffect } from "react";
import zh from "../locale/zh.json";
import en from "../locale/en.json";

export const name = "dsh-ai-global-llm-usage-ranking";
export const inject = ["slots", "locale"];
const route = "/api/dsh-ai-global-llm-usage-ranking/cloud";
const link = (id: string) =>
  "https://domery.ai/ai-chat?conversation=" + encodeURIComponent(id);
const call = (action: string, data = {}) =>
  fetch(route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
const shell = {
  border: "1px solid #8e99ac42",
  borderRadius: 18,
  maxWidth: 560,
  margin: "12px 0",
  overflow: "hidden",
  fontSize: 14,
  lineHeight: 1.5,
  background: "rgba(127,142,168,.045)",
};
const row = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "14px 16px",
  flexWrap: "wrap",
} as const;
const button = {
  font: "inherit",
  fontWeight: 600,
  cursor: "pointer",
  color: "#fff",
  background: "#24282d",
  textDecoration: "none",
  border: 0,
  padding: "9px 15px",
  borderRadius: 10,
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
};
const subtle = { fontSize: 12, opacity: 0.72 };
function UsageIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#162748" />
      <path
        d="M7 9h18M7 16h13M7 23h8"
        stroke="#72e4d0"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
function Account({ t, force = false, onDone }) {
  const [state, set] = useState("checking"),
    [url, setUrl] = useState("");
  useEffect(() => {
    let stop = false,
      timer;
    async function check() {
      try {
        const r = await call("account");
        if (!r.ok) throw Error();
        const s = await r.json();
        if (stop) return;
        if (s.status === "pending") {
          set("authorizing");
          timer = setTimeout(check, 2500);
        } else if (s.signedIn && (!force || url)) {
          set("connected");
          if (url) onDone?.();
        } else set("login");
      } catch {
        if (!stop) set("error");
      }
    }
    check();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [url]);
  async function begin() {
    try {
      set("checking");
      const r = await call("login", { locale: t("language") });
      const { authorizeUrl } = await r.json();
      if (!authorizeUrl?.startsWith("https://domery.ai/connect/authorize?"))
        throw Error();
      setUrl(authorizeUrl);
      set("authorizing");
      window.open(authorizeUrl, "_blank", "noopener,noreferrer");
    } catch {
      set("error");
    }
  }
  return (
    <section style={shell}>
      <div style={row}>
        <UsageIcon />
        <strong style={{ marginRight: "auto" }}>{t("product")}</strong>
        <span>{t(state)}</span>
      </div>
      <div style={row}>
        <div style={{ maxWidth: 300, ...subtle }}>{t("accountHint")}</div>
        {state === "authorizing" && url ? (
          <a href={url} style={button} target="_blank" rel="noreferrer">
            {t("authorize")} ↗
          </a>
        ) : (
          <button
            style={button}
            disabled={state === "checking"}
            onClick={begin}
          >
            {t(state === "connected" ? "reconnect" : "authorize")} ↗
          </button>
        )}
      </div>
    </section>
  );
}
function Card({ meta, t }) {
  const { id, mid } = meta;
  const [job, update] = useState<any>({
    state: meta.state === "ready" ? "checking" : meta.state,
  });
  const [round, refresh] = useState(0);
  useEffect(() => {
    if (!id || !mid) return;
    if (meta.state === "ready" && meta.compact && meta.hasImages === false)
      return;
    let stop = false,
      timer,
      errors = 0,
      missing = 0;
    async function poll() {
      try {
        const res = await call("status", { id, mid });
        if (res.status >= 500 || res.status === 429) throw Error();
        const data = await res.json();
        if (stop) return;
        errors = 0;
        if (data.state === "unresolved" && missing++ < 3) {
          update({ state: "pending" });
          timer = setTimeout(poll, 10000);
          return;
        }
        update(data.state ? data : { state: "error" });
        if (data.state === "pending") {
          missing = 0;
          timer = setTimeout(poll, 12000);
        }
      } catch {
        if (stop) return;
        if (++errors <= 3) {
          update({ state: "reconnecting" });
          timer = setTimeout(poll, 5000 * 2 ** (errors - 1));
        } else update({ state: "error" });
      }
    }
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id, mid, round]);
  const { state } = job;
  const [html, setHtml] = useState("");
  const [extra, setExtra] = useState({});
  const ready = state === "ready" || meta.state === "ready";
  // Older cards persisted false for Python dashboards. Recheck them by message.
  const targets = JSON.stringify(
    (meta.parts ?? [meta]).map((m) => ({
      mid: m.mid,
      board: m.hasDashboard !== false || !m.matchedInventory,
      images: m.hasImages,
    })),
  );
  useEffect(() => {
    if (!id || !mid || !ready) return;
    let stop = false;
    const messages = JSON.parse(targets);
    for (const m of messages) {
      if (m.mid !== mid && m.images)
        call("status", { id, mid: m.mid })
          .then((r) => (r.ok ? r.json() : null))
          .then((v) => {
            if (!stop && v?.summary)
              setExtra((old) => ({ ...old, [m.mid]: v.summary }));
          })
          .catch(() => {});
    }
    async function load() {
      for (const m of messages.reverse()) {
        if (stop) return;
        if (!m.board) continue;
        try {
          const res = await call("dashboard", { id, mid: m.mid });
          const v = res.ok ? await res.json() : null;
          if (!stop && v?.html) {
            setHtml(v.html);
            return;
          }
        } catch {}
      }
    }
    load();
    return () => {
      stop = true;
    };
  }, [id, mid, ready, targets]);
  if (state === "login" && !meta.preview?.unit)
    return (
      <Account
        t={t}
        force
        onDone={() => {
          update({ state: id ? "checking" : "authorized" });
          if (id) refresh((x) => x + 1);
        }}
      />
    );
  if (
    (state === "ready" && job.summary) ||
    (meta.state === "ready" &&
      meta.compact &&
      (state !== "login" || meta.preview?.unit))
  )
    return (
      <Report
        terminal={meta.terminal}
        question={meta.title}
        html={html}
        summary={job.summary || meta.compact}
        supplements={meta.parts?.slice(1).map((m) => ({
          summary: extra[m.mid] ?? m.compact,
          preview: m.preview,
        }))}
        preview={meta.preview}
        steps={meta.steps}
        t={t}
        href={link(id)}
      />
    );
  const busy = ["checking", "pending", "reconnecting"].includes(state);
  return (
    <section style={{ ...shell, maxWidth: 760 }}>
      <div style={{ ...row, borderBottom: "1px solid #8996a330" }}>
        <UsageIcon />
        <strong>{t("product")}</strong>
        <span
          role="status"
          style={{
            fontSize: 12,
            fontWeight: 600,
            padding: "4px 10px",
            borderRadius: 16,
            background: state === "ready" ? "#10aa8420" : "#d99a271c",
          }}
        >
          {t(state)}
        </span>
      </div>
      <div style={{ padding: "14px 18px 4px" }}>
        <div style={{ ...subtle, letterSpacing: 0.6 }}>
          {t("market")} · {t("source")}
        </div>
        {meta.title && !/domm?ery/i.test(meta.title) && (
          <div
            style={{ marginTop: 6, fontWeight: 600, overflowWrap: "anywhere" }}
          >
            {meta.title}
          </div>
        )}
        {busy && <p style={subtle}>{t("auto")}</p>}
        {!id && state === "error" && <p>{t("checkSubmission")}</p>}
      </div>
      <div style={row}>
        {id && !busy && state !== "ready" ? (
          <button
            style={button}
            onClick={() => {
              update({ state: "checking" });
              refresh((x) => x + 1);
            }}
          >
            {t("retry")}
          </button>
        ) : (
          <span style={subtle}>{t("note")}</span>
        )}
        <a
          href={id ? link(id) : "https://domery.ai/ai-chat"}
          target="_blank"
          rel="noreferrer"
          style={button}
        >
          {t("open")} ↗
        </a>
      </div>
    </section>
  );
}
function reports(snapshot, turn, bridge = false) {
  const entries = [];
  for (const key of snapshot.locations.getTurn(turn)) {
    const node = snapshot.nodes.get(key);
    if (bridge && node?.kind === "turn-tail") return [];
    const m = node?.kind === "tool-call" ? node.data?.root?.meta : null;
    if (m?.kind === "global-llm-usage-ranking") entries.push(m);
  }
  return groupResults(entries);
}
function Tail({ turn, useChat, t }) {
  const serialized = useChat((snapshot) =>
    JSON.stringify(reports(snapshot, turn.turn)),
  );
  return (
    <>
      {JSON.parse(serialized).map((meta, i) => (
        <Card key={(meta.mid || i) + ":" + meta.state} t={t} meta={meta} />
      ))}
    </>
  );
}
function ResultBridge({ meta, t, useChat }) {
  // Only the primary result owns this conversation until turnTail takes over.
  const value = useChat((snapshot) => {
    const last = snapshot.timeline?.turnOrder?.at(-1);
    if (last === undefined) return "";
    const group = reports(snapshot, last, true).find(
      (m) => m.id === meta.id && m.mid === meta.mid,
    );
    return group ? JSON.stringify(group) : "";
  });
  return value ? <Card meta={JSON.parse(value)} t={t} /> : null;
}
function Waiting({ t, preparing, callId }) {
  const [offline, setOffline] = useState(false);
  const [snapshot, setSnapshot] = useState<any>({});
  useEffect(() => {
    if (preparing || !callId) return;
    let stop = false,
      timer;
    async function poll() {
      try {
        const r = await call("progress", { callId: String(callId) });
        if (!r.ok) throw Error();
        const s = await r.json();
        if (!stop) setOffline(false);
        if (!stop && s.startedAt)
          setSnapshot((previous) => ({
            ...s,
            preview:
              JSON.stringify(previous.preview) === JSON.stringify(s.preview)
                ? previous.preview
                : s.preview,
          }));
      } catch {
        if (!stop) setOffline(true);
      }
      if (!stop) timer = setTimeout(poll, 3500);
    }
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [preparing, callId]);
  return (
    <Report
      busy
      t={t}
      connecting={preparing}
      question={snapshot.title}
      preview={snapshot.preview}
      offline={offline}
      html={snapshot.html}
    />
  );
}
export function apply(ctx) {
  // DSH restores tab records even after their provider was removed.
  let sidebar;
  ctx.inject?.(["sidebarRight"], (scoped) =>
    scoped.effect(() => {
      sidebar = scoped.sidebarRight;
      return () => {
        sidebar = undefined;
      };
    }, name + ".retire-tab"),
  );

  ctx.effect(
    () => ctx.locale.register(name, { en: en.messages, zh: zh.messages }),
    name + ".locale",
  );
  const slots = ctx.slots;
  const register = (slot, opts, component) =>
    slots.inject(slot, () =>
      slots.register({ name: slot, locale: name, ...opts }, (props) => {
        const snapshot = ctx.locale.getSnapshot?.() ?? ctx.locale.getLocale?.();
        const active =
          typeof snapshot === "string" ? snapshot : snapshot?.active;
        const lang = language(active ?? props.t?.("language"));
        const messages = lang === "zh" ? zh.messages : en.messages;
        const t = (key: string) =>
          Object.hasOwn(messages, key)
            ? messages[key]
            : (en.messages[key] ?? en.messages.error);
        useEffect(() => {
          if (slot !== "conversation.chat.turnTail") return;
          const active = sidebar?.active?.();
          if (active?.kind === name) sidebar.close(active.id);
        }, [props.turn?.turn]);
        const Component = component;

        return <Component {...props} t={t} />;
      }),
    );
  register("plugins.bundle.config", { key: name }, (props) => (
    <Account t={props.t} />
  ));
  register("conversation.chat.turnTail", { id: name + "/llm-usage" }, Tail);
  for (const key of ["llm_usage_analyze", "llm_usage_status"]) {
    register(
      "tool.call.toolview",
      { key },
      ({ block, t, phase, callId, useChat }) =>
        phase === "preparing" || phase === "start" ? (
          <Waiting
            key={callId ?? block.callId}
            callId={callId ?? block.callId}
            t={t}
            preparing={phase === "preparing"}
          />
        ) : (
          <>
            {block.meta?.compact && useChat && (
              <ResultBridge meta={block.meta} t={t} useChat={useChat} />
            )}
            {block.isError && !block.meta && (
              <span role="status" style={subtle}>
                {t("toolError")}
              </span>
            )}
          </>
        ),
    );
  }
}
