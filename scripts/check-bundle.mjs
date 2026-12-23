import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const read = (file) => readFileSync(file, "utf8");
const pkg = JSON.parse(read("package.json"));
const tools = pkg.dshx.contributes.tools;
let client;
const require = createRequire(import.meta.url);
runInNewContext(read("lib/client.js"), {
  window: {
    __ModuleLoader__: {
      load({ id, factory }) {
        assert.equal(id, pkg.name);
        client = factory(require);
      },
    },
  },
  navigator: { userAgent: "DSH" },
  document: { documentElement:{style:{}}, createElement: () => ({}) },
  URL,
  TextEncoder,
  TextDecoder,
  console,
});
const slots = [];
const ctx = {
  effect: (fn) => fn(),
  locale: { register() {} },
  slots: { inject: (_, fn) => fn(), register: (opts) => slots.push(opts) },
};
client.apply(ctx);
assert.deepEqual(
  slots.filter((x) => x.name === "tool.call.toolview").map((x) => x.key),
  tools,
);
assert.ok(slots.some((x) => x.name === "conversation.chat.turnTail"));
const host = read("lib/index.js")
  .replace(
    'import z from "@deepseek-ai/schemastery";',
    "const z={object:x=>x};",
  )
  .replace(
    'import { defineTool } from "@deepseek-ai/dsh-tools";',
    "const defineTool=x=>x;",
  );
const registered = [];
let route;
const mod = await import(
  "data:text/javascript;base64," + Buffer.from(host).toString("base64")
);
mod.apply({
  ...ctx,
  inject: (_, fn) =>
    fn({
      ...ctx,
      connection: {
        fetch: {
          register: (o) => {
            route = o.path;
          },
        },
      },
    }),
  tools: { register: (tool) => registered.push(tool.name) },
  systemPrompt: { section() {} },
});
assert.deepEqual(registered, tools);
assert.equal(route, "/api/" + pkg.name + "/cloud");
console.log("Mock DSH host and client registrations OK", registered, route);
