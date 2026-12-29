import {
  Preferences,
  Version,
  useAnalysisView,
  startUpdates,
  registerHome,
} from "./version.tsx";
import { newsNotice } from "./notice.ts";
import { flowText } from "./event-labels.ts";
import { approvalHint } from "./terms.ts";
import { LanguageMenu, useDisplay, translator, chatKey } from "./display.tsx";
import { groupResults } from "./turn.ts";
import { language } from "./language.ts";
import { Report } from "./report.tsx";

import { useState, useEffect, useRef } from "react";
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
function CloudTime({ t, start, end, done = false }: any) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (done || !start) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [start, done]);
  const seconds = Math.max(0, Math.floor(((end || now) - start) / 1000));
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        fontSize: 13,
        fontWeight: 600,
        color: "#119384",
        margin: "12px 0 2px",
      }}
    >
      {t(done ? "cloudDone" : "cloudRunning")}
      {start && (
        <span
          role="timer"
          style={{ fontVariantNumeric: "tabular-nums", fontWeight: 500 }}
        >
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      )}
    </div>
  );
}
const loginWarning = {
  zh: "此处的三个分析插件共用一次授权。在其他环境重新授权可能使当前登录失效。",
  "zh-Hant":
    "這裡的三個分析外掛共用一次授權。在其他環境重新授權可能使目前登入失效。",
  en: "All three analysis plugins here share one sign-in. Authorizing elsewhere may end this session.",
  ja: "3つの分析プラグインは認証を共有します。別の環境で再認証するとログアウトする場合があります。",
  ko: "분석 플러그인 3개는 로그인을 공유합니다. 다른 환경에서 재승인하면 로그아웃될 수 있습니다.",
  fr: "Les trois extensions partagent la connexion. Une autorisation ailleurs peut fermer cette session.",
  de: "Die drei Analyse-Plugins teilen die Anmeldung. Eine Freigabe in einer anderen Umgebung kann diese Sitzung beenden.",
  es: "Los tres complementos comparten la sesión. Autorizar en otro entorno puede cerrarla.",
  pt: "Os três plugins compartilham a sessão. Autorizar em outro ambiente pode encerrá-la.",
  ru: "Три плагина используют общий вход. Авторизация в другой среде может завершить этот сеанс.",
  id: "Ketiga plugin berbagi satu sesi. Otorisasi di tempat lain dapat mengakhiri sesi ini.",
  vi: "Ba tiện ích dùng chung phiên đăng nhập. Cấp quyền ở môi trường khác có thể kết thúc phiên này.",
};
function Account({ t, meta, scope, inputActions }: any) {
  useAnalysisView();
  const [state, set] = useState("checking"),
    [url, setUrl] = useState(""),
    [round, refresh] = useState(0);
  const [job, setJob] = useState<any>(null),
    [available, allow] = useState(false);
  const ticket = meta?.ticket;
  const busy = useRef(false);
  useEffect(() => {
    if (job) return;
    let stopped = false,
      timer,
      seq = 0;
    async function check() {
      if (busy.current) return;
      clearTimeout(timer);
      const n = ++seq;
      let watchReceipt = false;
      try {
        if (ticket && !meta.id) {
          const receipt = await (await call("receipt", { ticket })).json();
          if (stopped || seq !== n || busy.current) return;
          if (
            receipt.id ||
            receipt.state === "permission" ||
            receipt.state === "error"
          ) {
            setJob(receipt);
            return;
          }
          watchReceipt = !!receipt.available;
          allow(watchReceipt);
        }
        const r = await call("account");
        if (!r.ok) throw Error();
        const s = await r.json();
        if (stopped || seq !== n || busy.current) return;
        if (s.signedIn && !(s.status === "pending" && url)) {
          set("connected");
          // A chat reply can redeem this ticket while the original card stays mounted.
          if (watchReceipt && !document.hidden) timer = setTimeout(check, 3500);
          return;
        }
        set(
          s.status === "pending"
            ? "authorizing"
            : s.status === "expired"
              ? "expired"
              : s.status === "failed"
                ? "authFailed"
                : "login",
        );
        if (
          s.status === "pending" ||
          meta?.approval ||
          (watchReceipt && !document.hidden)
        )
          timer = setTimeout(check, s.status === "pending" ? 1800 : 6000);
      } catch {
        if (!stopped && seq === n && !busy.current) set("error");
      }
    }
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      seq++;
      clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [ticket, round, job]);
  async function act(resume: boolean) {
    if (busy.current) return;
    busy.current = true;
    set(resume ? (meta.id ? "restoring" : "submitting") : "checking");
    try {
      if (resume) {
        if (meta.approval) {
          const r = await call("confirm", { ticket: meta.approval });
          if (!r.ok || !(await r.json()).accepted) throw Error();
          return;
        }
        if (meta.id) {
          setJob({ id: meta.id, mid: meta.mid, startedAt: meta.startedAt });
          return;
        }
        const data = await (await call("resume", { ticket })).json();
        if (data.id || data.state === "permission" || data.state === "error")
          setJob(data);
        else refresh((x) => x + 1);
      } else {
        const r = await call("login", {
          locale: t("language"),
          reconnect: !meta && state === "connected",
        });
        const { authorizeUrl, signedIn } = await r.json();
        if (signedIn) {
          refresh((x) => x + 1);
          return;
        }
        if (!authorizeUrl?.startsWith("https://domery.ai/connect/authorize?"))
          throw Error();
        setUrl(authorizeUrl);
        window.open(authorizeUrl, "_blank", "noopener,noreferrer");
        refresh((x) => x + 1);
      }
    } catch {
      set("error");
    } finally {
      busy.current = false;
    }
  }
  if (job)
    return (
      <Card
        inputActions={inputActions}
        scope={scope}
        meta={{
          title: meta.title,
          lang: meta.lang,
          displayLang: meta.displayLang,
          ticket,
          resumed: true,
          terminal: true,
          ...job,
          state: job.state || "restoring",
        }}
      />
    );
  if (state === "submitting" || state === "restoring" || state === "checking")
    return (
      <div
        role="status"
        style={{ ...row, justifyContent: "flex-start", fontSize: 13 }}
      >
        <strong>{t("product")}</strong>
        {t(state === "checking" && ticket ? "restoring" : state)}
      </div>
    );
  const connected = state === "connected",
    resume = !!meta && connected;
  if (resume && !available && !meta.id && !meta.approval)
    return (
      <div role="status" style={{ ...subtle, padding: 10 }}>
        ✓ {t("authorized")}
      </div>
    );
  const waiting = state === "authorizing";
  return (
    <section style={shell} data-connected={connected}>
      <div style={row}>
        <UsageIcon />
        <LanguageMenu t={t} />
        <strong style={{ marginRight: "auto" }}>{t("product")}</strong>
        <span
          role="status"
          style={{ color: connected ? "#078579" : undefined }}
        >
          {t(state)}
        </span>
      </div>
      <div style={row}>
        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
          {resume && meta.title && !/domm?ery/i.test(meta.title) && (
            <div style={{ marginBottom: 5, overflowWrap: "anywhere" }}>
              {meta.title}
            </div>
          )}
          <div style={subtle}>
            {resume ? (
              meta.id ? (
                t("readOnly")
              ) : meta.approval ? (
                approvalHint(t.lang)
              ) : (
                t("continueHint")
              )
            ) : waiting ? (
              t("returnHint")
            ) : (
              <>
                {t("accountHint")}
                <div style={{ marginTop: 4 }}>
                  {loginWarning[t.lang] || loginWarning.en}
                </div>
              </>
            )}
          </div>
        </div>
        {waiting && url ? (
          <a href={url} style={button} target="_blank" rel="noreferrer">
            {t("reopen")} ↗
          </a>
        ) : (
          <button
            style={button}
            onClick={() =>
              state === "error" ? refresh((x) => x + 1) : act(resume)
            }
          >
            {state === "error"
              ? t("retry")
              : resume
                ? t(meta.id ? "restoreReport" : "continueAnalysis")
                : t(
                    waiting
                      ? "reopen"
                      : connected || state === "expired"
                        ? "reconnect"
                        : "authorize",
                  ) + " ↗"}
          </button>
        )}
      </div>
    </section>
  );
}
function Card({ inputActions, meta, scope = "", latest = false }) {
  useAnalysisView();
  const t = useDisplay(meta, scope);
  return (
    <CardBody
      latest={latest}
      inputActions={inputActions}
      meta={meta}
      t={t}
      scope={scope}
    />
  );
}
function CardBody({ inputActions, meta, t, scope, latest }) {
  const { id, mid } = meta;
  const [job, update] = useState<any>({
    state: meta.state === "ready" ? "checking" : meta.state,
  });
  const [round, refresh] = useState(0);
  useEffect(() => {
    if (!id || !mid || meta.state === "permission") return;
    if (meta.state === "ready" && meta.compact && meta.hasImages === false)
      return;
    let stop = false,
      timer,
      errors = 0,
      missing = 0;

    async function poll() {
      try {
        const res = await call("status", { id, mid, ticket: meta.ticket });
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
          timer = setTimeout(poll, meta.resumed ? 6000 : 12000);
        }
      } catch {
        if (stop) return;
        if (++errors <= 3) {
          update((previous) => ({ ...previous, state: "reconnecting" }));
          timer = setTimeout(poll, 5000 * 2 ** (errors - 1));
        } else update({ state: "error" });
      }
    }
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id, mid, round, meta.ticket, meta.resumed]);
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
  if (meta.resumed && state === "restoring")
    return (
      <div role="status" style={row}>
        {t("restoring")}
      </div>
    );
  if (meta.resumed && ["pending", "reconnecting", "checking"].includes(state))
    return (
      <>
        <CloudTime t={t} start={meta.startedAt} />
        <Report
          busy
          t={t}
          question={meta.title}
          preview={job.preview}
          html={job.html}
          offline={state === "reconnecting"}
          connecting={state === "checking"}
        />
      </>
    );
  if (state === "login" && !meta.preview?.unit)
    return (
      <Account t={t} scope={scope} meta={meta} inputActions={inputActions} />
    );
  if (
    (state === "ready" && job.summary) ||
    (meta.state === "ready" &&
      meta.compact &&
      (state !== "login" || meta.preview?.unit))
  )
    return (
      <>
        {meta.startedAt && progressLog.has(String(meta.startedAt)) && (
          <span
            hidden
            data-analysis-history={progressLog
              .get(String(meta.startedAt))
              ?.join(",")}
          />
        )}
        {meta.resumed && (
          <CloudTime
            t={t}
            start={job.finishedAt ? meta.startedAt : undefined}
            end={job.finishedAt}
            done
          />
        )}
        {(job.newsUnavailable ?? meta.newsUnavailable) && (
          <div
            role="status"
            data-news-unavailable=""
            style={{ ...subtle, padding: "8px 0" }}
          >
            {newsNotice(t.lang)}
          </div>
        )}
        <Report
          terminal={meta.terminal}
          question={meta.title}
          html={html}
          inputActions={inputActions}
          news={job.news ?? meta.news}
          summary={job.summary || meta.compact}
          supplements={meta.parts?.slice(1).map((m) => ({
            summary: extra[m.mid] ?? m.compact,
            preview: m.preview,
          }))}
          preview={job.preview ?? meta.preview}
          steps={meta.steps}
          t={t}
          href={link(id)}
        />
        {latest && <Version t={t} />}
      </>
    );
  if (state === "permission")
    return (
      <div role="alert" style={row}>
        <strong>{t("product")}</strong>
        {t("permission")}
      </div>
    );
  const busy = ["checking", "pending", "reconnecting"].includes(state);
  return (
    <section style={{ ...shell, maxWidth: 760 }}>
      <div style={{ ...row, borderBottom: "1px solid #8996a330" }}>
        <UsageIcon />
        <LanguageMenu t={t} />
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
  const grouped = groupResults(entries);
  return grouped.filter(
    (m, i) =>
      m.state !== "login" ||
      m.id ||
      i === grouped.findIndex((x) => x.state === "login" && !x.id),
  );
}
function Tail({ inputActions, turn, useChat, t, sessionId }) {
  const fallbackKey = useChat(chatKey);
  const scope = sessionId || fallbackKey;
  const serialized = useChat((snapshot) =>
    JSON.stringify(reports(snapshot, turn.turn)),
  );
  const latest = useChat((s) => s.timeline?.turnOrder?.at(-1) === turn.turn);
  const cards = JSON.parse(serialized);
  return (
    <>
      {cards.map((meta, i) => (
        <Card
          inputActions={inputActions}
          latest={latest && i === cards.length - 1}
          key={(meta.mid || meta.ticket || i) + ":" + meta.state}
          scope={scope}
          meta={meta}
        />
      ))}
    </>
  );
}
function ResultBridge({ inputActions, meta, t, useChat, sessionId }) {
  const fallbackKey = useChat(chatKey);
  const scope = sessionId || fallbackKey;
  // Only the primary result owns this conversation until turnTail takes over.
  const value = useChat((snapshot) => {
    const last = snapshot.timeline?.turnOrder?.at(-1);
    if (last === undefined) return "";
    const groups = reports(snapshot, last, true);
    const group = groups.find((m) => m.id === meta.id && m.mid === meta.mid);
    return group
      ? JSON.stringify({ ...group, lastResult: group === groups.at(-1) })
      : "";
  });
  const group = value ? JSON.parse(value) : null;
  return group ? (
    <Card
      latest={group.lastResult}
      inputActions={inputActions}
      meta={group}
      scope={scope}
    />
  ) : null;
}
// A remounted DSH tool starts folded again. Remember explicit gestures only.
// Per-window diagnostics contain elapsed times and UI state only.
const progressLog = new Map<string, string[]>();
function record(id: string, el: HTMLElement, kind: string, start: number) {
  if (!el.isConnected) return;
  id = String(start || id);
  if (progressLog.size >= 64 && !progressLog.has(id))
    progressLog.delete(progressLog.keys().next().value!);
  const history = progressLog.get(id) || [];
  const state = kind + "-" + (el.closest("[hidden]") ? "hidden" : "visible");
  if (history.at(-1)?.split("@")[0] !== state)
    history.push(
      state + "@" + Math.max(0, Math.round((Date.now() - start) / 1000)),
    );
  const recent = history.slice(-16);
  progressLog.set(id, recent);
  el.dataset.progressHistory = recent.join(",");
}
const foldedByUser = new Set<string>();
function JobStatus({ snapshot, t, callId }) {
  const statusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = statusRef.current;
    if (!el || !callId) return;
    let panel = el.closest<HTMLElement>('[hidden="until-found"]');
    let observer: MutationObserver | undefined;
    let gesture = 0;
    const onToggle = (e: Event) => {
      if (!panel || panel.contains(e.target as Node)) return;
      gesture = Date.now();
    };
    const frame = requestAnimationFrame(() => {
      if (!el.isConnected) return;
      panel = el.closest<HTMLElement>('[hidden="until-found"]') || panel;
      record(callId, el, "mount", snapshot.startedAt);
      if (!panel?.parentElement) return;
      panel.parentElement.addEventListener("click", onToggle, true);
      observer = new MutationObserver(() => {
        if (!panel?.isConnected) return;
        record(
          callId,
          el,
          Date.now() - gesture <= 800 ? "manual" : "auto",
          snapshot.startedAt,
        );
        if (Date.now() - gesture > 800) return;
        if (panel.hasAttribute("hidden")) {
          if (foldedByUser.size >= 128)
            foldedByUser.delete(foldedByUser.values().next().value!);
          foldedByUser.add(callId);
        } else foldedByUser.delete(callId);
      });
      observer.observe(panel, {
        attributes: true,
        attributeFilter: ["hidden"],
      });
      if (!foldedByUser.has(callId) && panel.hasAttribute("hidden"))
        panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      panel?.parentElement?.removeEventListener("click", onToggle, true);
    };
  }, [callId]);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - snapshot.startedAt) / 1000));
  const p = snapshot.preview;
  const n = p?.daily?.days?.length || p?.market?.dates?.length;
  const ready = !!(n || p?.grid?.length || p?.matrix);
  const labels = flowText(t.lang);
  const current = snapshot.checkingSources ? 3 : ready ? 4 : 5;
  useEffect(() => {
    if (statusRef.current)
      record(callId, statusRef.current, "stage" + current, snapshot.startedAt);
  }, [current, callId]);
  const ink = "light-dark(#6549bc,#c7bbff)";
  return (
    <div
      ref={statusRef}
      data-job-stage={current}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
        margin: "10px 0 4px",
        padding: "10px 12px",
        borderRadius: 10,
        color: ink,
        background: "color-mix(in srgb, " + ink + " 7%, transparent)",
        fontSize: 12,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          height: 8,
          width: 8,
          borderRadius: "50%",
          background: "currentColor",
          boxShadow:
            "0 0 0 4px color-mix(in srgb, " + ink + " 12%, transparent)",
        }}
      />
      <strong role="status" style={{ fontSize: 13 }}>
        {current === 5 ? t("fetching") : labels[current]}
      </strong>
      <span style={{ opacity: 0.85 }}>
        ✓ {ready ? labels[2] : labels[1]}
        {n ? " · " + n + "D" : ""}
      </span>
      <span
        style={{
          marginLeft: "auto",
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
      </span>
    </div>
  );
}
function Waiting({ initial, preparing, callId, useChat, sessionId }) {
  useAnalysisView(true);
  const fallbackKey = useChat?.(chatKey);
  const scope = sessionId || fallbackKey || "";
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
        if (!stop && (s.startedAt || s.displayLang))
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
  const t = useDisplay(
    snapshot.displayLang || snapshot.lang ? snapshot : initial,
    scope,
  );
  const prompt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!snapshot.approval) return;
    // DSH folds active tools. Ask its native disclosure to reveal the sign-in step once.
    const el = prompt.current;
    const panel = el?.closest('[hidden="until-found"]');
    if (panel) panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
    const frame = requestAnimationFrame(() =>
      el?.scrollIntoView({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [snapshot.approval]);
  if (snapshot.approval)
    return (
      <div data-signin="" ref={prompt}>
        <Account key={snapshot.approval} t={t} scope={scope} meta={snapshot} />
      </div>
    );
  return (
    <>
      {snapshot.startedAt && !offline && (
        <JobStatus snapshot={snapshot} t={t} callId={callId} />
      )}
      <Report
        busy
        t={t}
        inlineProgress={!!snapshot.startedAt && !offline}
        reportLang={snapshot.lang}
        connecting={preparing}
        question={snapshot.title}
        preview={snapshot.preview}
        offline={offline}
        html={snapshot.html}
      />
    </>
  );
}
export function apply(ctx) {
  registerHome(ctx);
  ctx.effect(startUpdates, name + ".updates");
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
        const t = translator(lang);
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
    <Preferences Account={Account} t={props.t} />
  ));
  register("conversation.chat.turnTail", { id: name + "/llm-usage" }, Tail);
  for (const key of ["llm_usage_analyze", "llm_usage_status"]) {
    register(
      "tool.call.toolview",
      { key },
      ({ block, inputActions, t, phase, callId, useChat, sessionId }) =>
        phase === "preparing" || phase === "start" ? (
          <Waiting
            key={callId ?? block.callId}
            callId={callId ?? block.callId}
            useChat={useChat}
            sessionId={sessionId}
            initial={{
              ...block.meta,
              title:
                block.meta?.title ??
                block.input?.question ??
                block.arguments?.question,
            }}
            preparing={phase === "preparing"}
          />
        ) : (
          <>
            {block.meta?.compact && useChat && (
              <ResultBridge
                inputActions={inputActions}
                meta={block.meta}
                t={t}
                useChat={useChat}
                sessionId={sessionId}
              />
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
