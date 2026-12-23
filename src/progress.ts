import { draftFile, readDashboard } from "./dashboard.ts";
import { parquetMetadata, parquetReadObjects } from "hyparquet";
import { normalizeWorkspaceFiles } from "./fragment.ts";
import { assemble, parseCsv, type Preview } from "./usage-data.ts";
import type { DomeryApi } from "./api.ts";

const limit = 2 * 1024 * 1024;
export async function readTable(
  file: { name: string; fileUrl: string },
  signal: AbortSignal,
) {
  const u = new URL(file.fileUrl);
  if (
    u.protocol !== "https:" ||
    u.port ||
    u.username ||
    u.password ||
    !/^dola-singapore-1258344701\.(?:cos-internal\.ap-singapore\.tencentcos\.cn|cos\.ap-singapore\.myqcloud\.com)$/.test(
      u.hostname,
    )
  )
    throw Error("Unexpected storage origin");
  const r = await fetch(u, { signal, redirect: "error", credentials: "omit" });
  const size = Number(r.headers.get("content-length"));
  if (
    !r.ok ||
    !r.body ||
    !(size > 0 && size <= limit) ||
    (r.headers.get("content-encoding") &&
      r.headers.get("content-encoding") !== "identity")
  ) {
    await r.body?.cancel();
    throw Error("Invalid preview size");
  }
  const buf = await r.arrayBuffer();
  if (buf.byteLength !== size) throw Error("Truncated file");
  if (/\.csv$/i.test(file.name)) return parseCsv(new TextDecoder().decode(buf));
  const meta = parquetMetadata(buf);
  if (
    meta.num_rows > 5000 ||
    meta.schema.length > 80 ||
    meta.row_groups.reduce((sum, g) => sum + Number(g.total_byte_size), 0) >
      8 * limit
  )
    return [];
  return parquetReadObjects({ file: buf, metadata: meta });
}
export function activity(response: any, mid: string) {
  const data = response?.data?.messages ?? response?.data;
  const events = Array.isArray(data)
    ? data.find((x) => x.message_id === mid && x.message_type !== "user")
        ?.content
    : null;
  if (!Array.isArray(events)) return [];
  const labels = new Map([
    ["text2sql_and_execute", "query"],
    ["execute_sql", "query"],
    ["load_data", "load"],
    ["execute_python", "compute"],
    ["generate_python_chart", "draw"],
  ]);
  return events
    .filter(
      (x) =>
        x.type === "tool-result" &&
        x.toolStatus === "success" &&
        labels.has(x.toolName),
    )
    .map((x) => labels.get(x.toolName))
    .filter((v, i, a) => a.indexOf(v) === i);
}
// Per-call state only. A later turn must not adopt the previous turn's files.
export function tracker(id: string, prefix: string, followUp = false) {
  const tables = new Map<string, any[]>();
  let finalFiles: { name: string }[] | undefined;
  let draft: Awaited<ReturnType<typeof readDashboard>>;
  let current: Preview = {},
    last = -Infinity;
  const startedAt = Date.now();
  let inFlight: Promise<void> | undefined;
  async function refresh(api: DomeryApi, signal: AbortSignal, final: boolean) {
    const all = normalizeWorkspaceFiles(await api.workspaceFiles(id));
    if (final) finalFiles = all.map(({ name }) => ({ name }));
    const files = all.filter(
      (f) =>
        /\.(csv|parquet)$/i.test(f.name) &&
        f.name.startsWith(prefix) &&
        /^(ranking|daily)\.(csv|parquet)$/i.test(f.name.slice(prefix.length)),
    );
    const chosen = files.sort((a, b) => a.name.localeCompare(b.name));
    const todo = chosen.filter((f) => final || !tables.has(f.path));
    for (let i = 0; i < todo.length; i += 3) {
      signal.throwIfAborted();
      await Promise.allSettled(
        todo.slice(i, i + 3).map(async (f) => {
          const rows = await readTable(f, signal);
          if (rows.length && !signal.aborted) tables.set(f.path, rows);
        }),
      );
    }
    if (signal.aborted) return;
    const next = assemble(
      chosen.flatMap((f) => (tables.has(f.path) ? [tables.get(f.path)!] : [])),
    );
    current = {
      ...(next.unit ? next : current),
      fileCount: Math.max(current.fileCount || 0, files.length),
    };
    if (!final) {
      const file = draftFile(all, prefix, followUp);
      if (file) {
        const nextBoard = await readDashboard(file, signal, draft).catch(
          () => undefined,
        );
        if (nextBoard && !signal.aborted) draft = nextBoard;
      }
    }
  }
  return {
    finalFiles: () => finalFiles,
    snapshot: () => ({ startedAt, preview: current, html: draft?.html }),
    async tick(
      getApi: (signal: AbortSignal) => Promise<DomeryApi>,
      signal: AbortSignal,
      final = false,
    ) {
      if (inFlight) {
        if (!final) return;
        await inFlight;
      }
      if (!final && Date.now() - last < 15000) return;
      last = Date.now();
      const scoped = AbortSignal.any([signal, AbortSignal.timeout(6500)]);
      inFlight = getApi(scoped)
        .then((api) => refresh(api, scoped, final))
        .catch(() => {})
        .finally(() => {
          inFlight = undefined;
        });
      await inFlight;
    },
  };
}

// Older cards saved ranking rows but discarded trends spanning the comparison period.
// Only attempt recovery for one unambiguous pair. The client also checks every rank.
export async function recoverTrend(
  api: DomeryApi,
  id: string,
  signal: AbortSignal,
) {
  const files = normalizeWorkspaceFiles(await api.workspaceFiles(id));
  const pairs = files.filter(
    (f) =>
      /^analysis_[a-f0-9]{8}_ranking\.csv$/i.test(f.name) &&
      files.some(
        (d) => d.name === f.name.replace(/ranking\.csv$/i, "daily.csv"),
      ),
  );
  if (pairs.length !== 1) return {};
  const prefix = pairs[0].name.slice(0, -11);
  const job = tracker(id, prefix);
  await job.tick(async () => api, signal, true);
  return job.snapshot().preview;
}
