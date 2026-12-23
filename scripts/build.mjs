import { readFileSync } from "node:fs";
import { build } from "esbuild";
const common = {
  bundle: true,
  external: ["@deepseek-ai/*", "react", "react/*"],
  target: "es2022",
  legalComments: "inline",
};
await build({
  ...common,
  entryPoints: ["src/index.ts"],
  platform: "node",
  format: "esm",
  outfile: "lib/index.js",
});
await build({
  ...common,
  entryPoints: ["src/client.tsx"],
  platform: "browser",
  minify: true,
  define: {
    __LOCAL_ECHARTS__: JSON.stringify(
      readFileSync("node_modules/echarts/dist/echarts.min.js", "utf8"),
    ),
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  format: "cjs",
  jsx: "automatic",
  loader: { ".png": "dataurl" },
  outfile: "lib/client.js",
  banner: {
    js: 'window.__ModuleLoader__.load({id:"dsh-ai-global-llm-usage-ranking",factory:(require)=>{ var module={exports:{}}; var exports=module.exports;',
  },
  footer: { js: "return module.exports; }});" },
});
