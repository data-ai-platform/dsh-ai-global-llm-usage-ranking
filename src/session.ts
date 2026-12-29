import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  writeFile,
  rename,
  unlink,
  readFile,
  stat,
} from "node:fs/promises";
import { dirname } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type { DomeryConfig } from "./config.ts";
import { DomeryApiError } from "./api.ts";
export const fingerprint = (s: string) =>
  createHash("sha256").update(s.trim()).digest("hex");
type Extra = {
  key: string;
  renewedFrom?: string;
  expires: number;
  refresh: string;
  rejected?: boolean;
};
async function atomic(path: string, value: string) {
  const tmp = path + "." + randomUUID();
  try {
    await writeFile(tmp, value, { flag: "wx", mode: 0o600 });
    await rename(tmp, path);
  } finally {
    await unlink(tmp).catch(() => {});
  }
}
async function locked<T>(path: string, fn: () => Promise<T>) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const lock = path + ".renew.lock";
  for (let i = 0; ; i++) {
    try {
      await writeFile(lock, "", { flag: "wx", mode: 0o600 });
      break;
    } catch (e) {
      if (e.code !== "EEXIST" || i >= 220)
        throw new DomeryApiError("network", "Account busy");
      const age = Date.now() - (await stat(lock).catch(() => null))?.mtimeMs;
      if (age > 60000) await unlink(lock).catch(() => {});
      await delay(75);
    }
  }
  try {
    return await fn();
  } finally {
    await unlink(lock).catch(() => {});
  }
}
async function snapshot(path: string) {
  const token = await readFile(path, "utf8")
    .then((v) => v.trim())
    .catch(() => "");
  const extra: Extra = await readFile(path + ".session", "utf8")
    .then((s) => JSON.parse(s))
    .catch(() => null);
  return {
    token,
    meta: token && extra?.key === fingerprint(token) ? extra : null,
  };
}
async function store(
  path: string,
  grant: any,
  previous = "",
  renewedFrom = "",
) {
  const token = grant.access_token.trim();
  if (!token) throw new Error("Empty access token");
  const ttl = Number(grant.expires_in);
  const meta: Extra = {
    renewedFrom,
    key: fingerprint(token),
    expires: Number.isFinite(ttl) && ttl > 0 ? Date.now() + ttl * 1000 : 0,
    refresh:
      typeof grant.refresh_token === "string" && grant.refresh_token.trim()
        ? grant.refresh_token.trim()
        : previous,
  };
  // Keep the original plaintext token format for sibling plugins. Ignore stale metadata.
  await atomic(path + ".session", JSON.stringify(meta));
  await atomic(path, token);
  return token;
}
export const saveGrant = (path: string, grant: unknown) =>
  locked(path, () => store(path, grant));
export async function invalid(path: string) {
  const { meta } = await snapshot(path);
  return !!(
    meta?.rejected ||
    (meta?.expires && meta.expires <= Date.now() && !meta.refresh)
  );
}
export async function credential(c: DomeryConfig, denied = "", send = fetch) {
  const path = c.tokenFile;
  const initial = await snapshot(path);
  if (!initial.token || initial.meta?.rejected) return "";
  if (
    !denied &&
    (!initial.meta?.expires || initial.meta.expires > Date.now() + 30000)
  )
    return initial.token;
  return locked(path, async () => {
    const { token, meta } = await snapshot(path);
    if (!token || meta?.rejected) return "";
    if (token !== (denied || initial.token))
      return !denied || meta?.renewedFrom === fingerprint(denied) ? token : "";
    if (!denied && (!meta?.expires || meta.expires > Date.now() + 30000))
      return token;
    if (meta?.refresh) {
      let res, json;
      try {
        res = await send(c.oauthTokenUrl, {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(Math.min(c.requestTimeoutMs, 12000)),
          body: new URLSearchParams({
            grant_type: "refresh_token",
            client_id: c.oauthClientId,
            refresh_token: meta.refresh,
          }),
        });
        json = await res.json();
      } catch {
        throw new DomeryApiError("network", "Renewal unavailable");
      }
      if (
        res.ok &&
        typeof json?.access_token === "string" &&
        json.access_token.trim()
      ) {
        if ((await snapshot(path)).token !== token) return "";
        return store(path, json, meta.refresh, fingerprint(token));
      }
      if (
        ![400, 401].includes(res.status) ||
        !["invalid_grant", "unsupported_grant_type"].includes(json?.error)
      )
        throw new DomeryApiError("network", "Renewal unavailable");
    }
    if (!denied && meta?.expires > Date.now()) return token;
    await atomic(
      path + ".session",
      JSON.stringify({
        key: fingerprint(token),
        expires: meta?.expires || 0,
        refresh: "",
        rejected: true,
      }),
    );
    return "";
  });
}
