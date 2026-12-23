import { normalizeWorkspaceFiles } from "./fragment.ts";
const allowed = new Set([
  "dola-singapore-1258344701.cos-internal.ap-singapore.tencentcos.cn",
  "dola-singapore-1258344701.cos.ap-singapore.myqcloud.com",
]);
export function reportRef(
  response: any,
  mid: string,
  files?: { name: string }[],
) {
  const list = response?.data?.messages ?? response?.data;
  if (!Array.isArray(list)) return;
  const msg = list.find(
    (m) =>
      m.message_id === mid &&
      m.message_type !== "user" &&
      Number(m.status) === 0,
  );
  if (!msg || msg.status == null) return;
  const events = Array.isArray(msg.content) ? msg.content : [];
  for (const e of [...events].reverse()) {
    if (
      e?.type !== "tool-content" ||
      e.toolName !== "gen_and_render_html" ||
      e.toolStatus !== "success" ||
      !Array.isArray(e.content)
    )
      continue;
    for (const tab of e.content) {
      const match = String(tab.text).match(
        /type=html-file(?:&amp;|&)fileId=([a-zA-Z0-9_-]{1,120})(?=['"&\s]|$)/,
      );
      if (match)
        return !files ||
          files.filter((f) => f.name === match[1] + ".html").length === 1
          ? match[1]
          : undefined;
    }
  }
  // Python can write a complete dashboard without a render event. Require
  // an exact filename in this answer AND its immediately preceding request.
  const request = list[list.indexOf(msg) - 1];
  if (
    request?.message_type !== "user" ||
    events.some((e) => e?.toolName === "gen_and_render_html")
  )
    return;
  const prefixes = new Set(
    (JSON.stringify(request.content) ?? "").match(/analysis_[a-f0-9]{8}_/g),
  );
  if (prefixes.size !== 1) return;
  const [prefix] = prefixes;
  const names = new Set(
    (JSON.stringify(msg.content) ?? "")
      .match(/\banalysis_[a-f0-9]{8}_[a-zA-Z0-9_-]{1,100}(?=\.html\b)/g)
      ?.filter((n) => n.startsWith(prefix)),
  );
  if (files) {
    // Generated code can mention discarded names. Intersect with actual files,
    // never take an arbitrary HTML or borrow another message's dashboard.
    const matches = files.filter(
      (f) => f.name.endsWith(".html") && names.has(f.name.slice(0, -5)),
    );
    return matches.length === 1 ? matches[0].name.slice(0, -5) : undefined;
  }
  if (names.size === 1) return [...names][0];
}
export function draftFile(files, prefix, followUp) {
  const html = files.filter((f) => /\.html?$/i.test(f.name));
  const scoped = html.filter((f) => f.name.startsWith(prefix));
  if (scoped.length === 1) return scoped[0];
  if (followUp) return;
  const candidates = html.filter((f) =>
    /dashboard|report|analysis|看板|报告/i.test(f.name),
  );
  return candidates.length === 1
    ? candidates[0]
    : html.length === 1
      ? html[0]
      : undefined;
}
export async function readDashboard(file, signal: AbortSignal, previous?: any) {
  if (!file?.fileUrl) return;
  const u = new URL(file.fileUrl);
  if (
    u.protocol !== "https:" ||
    !allowed.has(u.hostname) ||
    u.port ||
    u.username ||
    u.password ||
    !normalizeName(file.name)
  )
    return;
  const old = previous?.path === file.path ? previous : null;
  const res = await fetch(u, {
    credentials: "omit",
    redirect: "error",
    signal,
    headers: old?.etag ? { "If-None-Match": old.etag } : {},
  });
  if (res.status === 304) return old;
  const bytes = Number(res.headers.get("content-length"));
  if (
    !res.ok ||
    !(bytes > 0 && bytes <= 2000000) ||
    (res.headers.get("content-encoding") &&
      !/^identity$/i.test(res.headers.get("content-encoding")))
  ) {
    await res.body?.cancel();
    return;
  }
  const raw = await res.arrayBuffer();
  if (raw.byteLength !== bytes) return;
  const source = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  // A standalone export can embed the full Apache ECharts UMD distribution.
  // Remove only the library-only script. board.tsx supplies our local runtime.
  const html = source.replace(
    /<script\s*>([\s\S]*?)<\/script\s*>/gi,
    (tag, code) => {
      if (
        code.length < 400000 ||
        !code.includes("Apache Software Foundation") ||
        !code.includes(".echarts={}") ||
        !/[.]version=["'][56]\.\d+\.\d+["']/.test(code) ||
        !/Object\.defineProperty\(\w+,["']__esModule["'],\{value:!0\}\)\}\)\);\s*$/.test(
          code,
        )
      )
        return tag;
      return "";
    },
  );
  if (
    new TextEncoder().encode(html).length > 700000 ||
    !/<html[\s>]/i.test(html) ||
    !/<\/html\s*>/i.test(html) ||
    /q-signature=|x-cos-security-token=|domery_sk_/i.test(html)
  )
    return;
  return { path: file.path, etag: res.headers.get("etag"), html };
}
function normalizeName(name) {
  return (
    typeof name === "string" && /\.html?$/i.test(name) && !/[\/\\]/.test(name)
  );
}
export async function fetchDashboard(api, id, mid, signal) {
  const messages = await api.listMessages(id, false);
  const all = normalizeWorkspaceFiles(await api.workspaceFiles(id));
  const ref = reportRef(messages, mid, all);
  if (!ref) return {};
  const files = all.filter((f) => f.name === ref + ".html");
  if (files.length !== 1) return {};
  const result = await readDashboard(files[0], signal);
  return result ? { html: result.html } : {};
}
