import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createUpdater, newer } from "@data-ai-platform/dsh-plugin-sdk/updates";
import { locales } from "../src/ui-locale.ts";
const name = "example",
  build = "1.2.9",
  target = "1.2.10",
  base = "/dsh-market/api/v1/";
function fixture(t) {
  const store = new Map(),
    calls = [];
  const x = {
    name,
    source: "npm",
    installedVersion: build,
    latestVersion: target,
    updateAvailable: true,
  };
  const c = {
    runtime: "desktop",
    bootId: "one",
    profile: "desktop",
    features: { check: true, update: true, progress: true },
    endpoints: { updates: base + "updates", operations: base + "operations" },
  };
  const o = {
    operationId: "abc",
    kind: "update",
    packageName: name,
    beforeVersion: build,
    installedVersion: target,
    state: "succeeded",
    outcome: { restartRequired: false },
  };
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
  t.mock.method(globalThis, "fetch", async (path, opt) => {
    calls.push([path, opt.body]);
    assert.equal(opt.mode, "same-origin");
    if (path === "/dsh-market/updates")
      return Response.json({
        updates: {
          [name]: {
            kind: x.source,
            current: x.installedVersion,
            latest: x.latestVersion,
            updateAvailable: x.updateAvailable,
          },
        },
      });
    const payload =
      path === base + "capabilities"
        ? c
        : opt.body
          ? { operation: { operationId: "abc" } }
          : path.includes("operations?")
            ? { operation: o }
            : { package: x };
    return Response.json({ schema: "dsh-market/update-api/v1", ...payload });
  });
  return { c, x, o, calls, u: createUpdater(name, build) };
}
test("labels cover every control in each UI language", () => {
  const m = JSON.parse(
    readFileSync(
      new URL(import.meta.resolve("@data-ai-platform/dsh-plugin-sdk/labels")),
    ),
  );
  assert.deepEqual(Object.keys(m).sort(), Object.keys(locales).sort());
  for (const dict of Object.values(m)) {
    assert.deepEqual(Object.keys(dict), Object.keys(m.en));
    assert.ok(Object.values(dict).every((x) => x.trim()));
  }
});
test("compare stable versions numerically", () => {
  assert.ok(newer(target, build));
  for (const v of [build, "1.2.8", "latest", "2.3.4-beta"])
    assert.ok(!newer(v, build));
});
test("daily check, per-release snooze and manual recheck", async (t) => {
  const { u, x, calls } = fixture(t);
  await Promise.all([u.check(), u.check()]);
  await u.check();
  assert.equal(calls.length, 3);
  u.later();
  const v = createUpdater(name, build);
  await v.check();
  assert.equal(calls.length, 4);
  assert.ok(v.get().until > Date.now() + 71 * 3600000);
  x.latestVersion = "1.3.0";
  await v.check(true);
  assert.equal(v.get().until, 0);
  v.toggle(false);
  await createUpdater(name, build).check();
  assert.equal(calls.length, 7);
});
test("held, non npm, no capability or changed target never post", async (t) => {
  const { u, x, c, calls } = fixture(t);
  x.updateAvailable = false;
  await u.check();
  assert.equal(u.get().phase, "held");
  await u.update();
  x.updateAvailable = true;
  await u.check(true);
  x.latestVersion = "1.4.0";
  await u.update();
  c.features.update = false;
  await u.check(true);
  await u.update();
  x.source = "file";
  await u.check(true);
  assert.equal(u.get().phase, "missing");
  await u.update();
  assert.equal(calls.filter((x) => x[1]).length, 0);
});
test("one POST for concurrent clicks, old desktop UI requires restart", async (t) => {
  const { u, calls } = fixture(t);
  await u.check();
  await Promise.all([u.update(), u.update()]);
  assert.deepEqual(
    calls.filter((x) => x[1]),
    [[base + "updates", JSON.stringify({ packageName: name })]],
  );
  assert.equal(u.get().phase, "restart");
  assert.equal(u.get().version, target);
});
test("202 and a stale installed version are not success", async (t) => {
  const { u, o } = fixture(t);
  o.installedVersion = build;
  await u.check();
  await u.update();
  assert.equal(u.get().phase, "failed");
});
test("desktop reloaded with an older client than disk", async (t) => {
  const { u, x } = fixture(t);
  x.installedVersion = target;
  x.updateAvailable = false;
  await u.check();
  assert.equal(u.get().phase, "restart");
});
test("local packages show an advisory without switching to npm", async (t) => {
  const { u, x, calls } = fixture(t);
  x.source = "linked";
  await u.check();
  assert.equal(u.get().phase, "manual");
  await u.update();
  assert.equal(calls.filter((x) => x[1]).length, 0);
  x.latestVersion = "1.0.0";
  x.updateAvailable = false;
  await u.check(true);
  assert.equal(u.get().phase, "local");
});

import {
  maintenance,
  guardUpdates,
} from "@data-ai-platform/dsh-plugin-sdk/host";
import { idle, visit, enqueue } from "@data-ai-platform/dsh-plugin-sdk/queue";
import { release, chooseNotice } from "@data-ai-platform/dsh-plugin-sdk/notes";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
test("per-plugin overrides persist and stop with checks", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "analysis-update-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const host = maintenance(name, root);
  assert.equal((await host({})).prefs.install, undefined);
  const off = guardUpdates(() => true);
  try {
    assert.equal((await host({})).busy, true);
  } finally {
    off();
  }
  const again = maintenance(name, root);
  await host({ patch: { install: true, check: true } });
  assert.equal((await again({})).prefs.install, true);
  await host({ patch: { check: false } });
  assert.equal((await again({})).prefs.install, false);
  await host({ patch: { retry: target } });
  const data = await again({});
  assert.equal(data.prefs.failures, 1);
  assert.ok(data.prefs.after > Date.now());
  await host({ patch: { retry: target, clear: true } });
  assert.equal((await again({})).prefs.failures, 0);
});
test("typing and active tools block idle, package jobs run one at a time", async () => {
  const leave = visit(true);
  assert.equal(idle(Date.now() + 125000), false);
  leave();
  assert.equal(idle(), false);
  assert.equal(idle(Date.now() + 125000), true);
  const steps = [];
  await Promise.all(
    [1, 2, 3].map((i) =>
      enqueue(async () => {
        steps.push(i);
        await new Promise((r) => setTimeout(r, 8));
        steps.push(-i);
      }),
    ),
  );
  assert.deepEqual(steps, [1, -1, 2, -2, 3, -3]);
});
test("feature, routine and important updates use distinct surfaces", () => {
  assert.equal(chooseNotice("available", "routine", true, 0), "none");
  assert.equal(chooseNotice("available", "routine", false, 0), "normal");
  assert.equal(chooseNotice("available", "feature", false, 0), "feature");
  assert.equal(chooseNotice("available", "important", true, 0), "important");
  assert.equal(chooseNotice("failed", "important", true, 2), "none");
  assert.equal(chooseNotice("failed", "important", true, 3), "error");
  assert.equal(chooseNotice("held", "important", false, 0), "none");
  const list = JSON.parse(
    readFileSync(new URL("../release-notes.json", import.meta.url)),
  );
  for (const n of list)
    for (const l of Object.keys(locales))
      assert.equal(release(list, n.version, l).text, n.text[l]);
  assert.equal(release(list, "99.99.99", "en"), undefined);
  assert.equal(
    release(
      [{ version: target, level: "important", text: { en: "bad\ntext" } }],
      target,
      "en",
    ),
    undefined,
  );
});
test("focus & conversation checks share a 15-minute cache while the app stays open", async (t) => {
  const { calls } = fixture(t);
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const a = createUpdater(name, build, async () => ({
    prefs: { check: true },
    notes: [],
  }));
  await Promise.all([a.enter(), a.enter()]);
  assert.equal(calls.length, 3);
  now += 899000;
  await a.enter();
  assert.equal(calls.length, 3);
  now += 2000;
  await a.enter();
  assert.equal(calls.length, 6);
  now += 3600001;
  await a.check();
  assert.equal(calls.length, 9);
});
test("startup, periodic and foreground checks outlive the report, then dispose", async (t) => {
  const { scheduler } = await import("@data-ai-platform/dsh-plugin-sdk/queue");
  const events = new EventTarget();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  globalThis.window = events;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const checks = [];
  let idleChecks = 0;
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const stop = scheduler(
    (f) => checks.push(f),
    () => idleChecks++,
  );
  t.mock.timers.tick(59999);
  assert.deepEqual(checks, []);
  t.mock.timers.tick(1);
  assert.deepEqual(checks, [false]);
  events.dispatchEvent(new Event("focus"));
  assert.equal(checks.at(-1), true);
  t.mock.timers.tick(3600000);
  assert.deepEqual(checks, [false, true, false]);
  assert.ok(idleChecks > 1);
  stop();
  events.dispatchEvent(new Event("focus"));
  assert.equal(checks.length, 3);
});
test("no auto-install while a tool is running or when consent is withdrawn", async (t) => {
  const { calls } = fixture(t);
  let tick;
  const events = new EventTarget();
  globalThis.window = events;
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  t.mock.method(globalThis, "setInterval", (fn, time) => {
    if (time === 15000) tick = fn;
    return 0;
  });
  const prefs = { install: true, check: true };
  let busy = true;
  const u = createUpdater(name, build, async () => ({
    prefs,
    busy,
    notes: [],
  }));
  const stop = u.start();
  await u.enter();
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 150000);
  tick();
  await new Promise((r) => setTimeout(r, 25));
  busy = false;
  prefs.install = false;
  tick();
  await new Promise((r) => setTimeout(r, 25));
  stop();
  assert.equal(calls.filter((c) => c[1]).length, 0);
});

test("idle defaults depend on source, runtime and existing choice", async (t) => {
  const { x, c } = fixture(t);
  for (const [source, runtime, prefs, expected] of [
    ["npm", "desktop", {}, true],
    ["npm", "desktop", { install: false }, false],
    ["npm", "desktop", { check: false }, false],
    ["linked", "desktop", { install: true }, false],
    ["npm", "web", {}, false],
  ]) {
    x.source = source;
    c.runtime = runtime;
    const u = createUpdater(name, build, async ({ patch }) => ({
      prefs: Object.assign(prefs, patch),
      notes: [],
    }));
    await u.check(true);
    assert.equal(u.get().install, expected);
    if (expected) {
      await u.optIn(false);
      await u.check(true);
      assert.equal(u.get().install, false);
    }
  }
});
