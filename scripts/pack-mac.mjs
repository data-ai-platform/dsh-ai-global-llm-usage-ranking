import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, chmodSync } from "node:fs";
const { name, version } = JSON.parse(readFileSync("package.json", "utf8"));
const release = name + "-" + version;
mkdirSync("dist", { recursive: true });
if (!process.argv.includes("--reuse")) execFileSync("npm", ["pack", "--pack-destination", "dist"], {
  stdio: "inherit",
});
const installer = readFileSync("scripts/install.command", "utf8");
if (!installer.includes('archive="' + release + '.tgz"'))
  throw Error("Update installer version before packing");
copyFileSync("scripts/install.command", "dist/install.command");
chmodSync("dist/install.command", 0o755);
copyFileSync("README.md", "dist/README.md");
copyFileSync("README.zh.md", "dist/README.zh.md");
execFileSync(
  "zip",
  [
    "-q",
    release + "-mac.zip",
    release + ".tgz",
    "README.md",
    "README.zh.md",
    "install.command",
  ],
  { cwd: "dist" },
);
