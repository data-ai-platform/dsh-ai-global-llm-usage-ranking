import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { continuations } from "../src/resume.ts";
test("timing and file scope survive a fresh host, without another submission", async () => {
  const root = await mkdtemp(join(tmpdir(), "cloud-time-"));
  try {
    let calls = 0;
    const pending = continuations("test", 5000, root);
    const ids = {
      id: "c",
      mid: "m",
      startedAt: Date.now() - 6000,
      prefix: "analysis_abc_",
      followUp: true,
    };
    const key = pending.hold(async () => {
      calls++;
      return { ...ids };
    });
    await pending.resolve(key, true);
    assert.equal(await pending.finish(key, "c", "other"), undefined);
    const restored = continuations("test", 5000, root);
    assert.deepEqual(await restored.resolve(key, false), ids);
    const end = await pending.finish(key, "c", "m");
    assert.ok(end >= ids.startedAt + 6000);
    assert.deepEqual(await restored.resolve(key, true), {
      ...ids,
      finishedAt: end,
    });
    assert.equal(await restored.finish(key, "c", "m"), end);
    assert.equal(calls, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
