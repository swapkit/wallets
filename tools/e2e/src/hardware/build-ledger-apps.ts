import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createTempFolder, removeFolder } from "../temp-folders";
import { APPS_DIR } from "./ledger";

const BUILDER =
  "ghcr.io/ledgerhq/ledger-app-builder/ledger-app-builder-lite@sha256:a1004ba31f4eaf6b0d757534c840f60c0a1c4d54a54ddaf2b6a9a40d90befb50";
// Ledger publishes no builds for its simulator, so they are made from its source. Each commit is the version tested
const APPS = {
  bitcoin: { commit: "4a81b95bf4b21294173283eef705487824e5821d", options: ["COIN=bitcoin"], repo: "app-bitcoin-new" },
  ethereum: { commit: "692cf0f760171281234b75ae353ad1aa9e03cded", options: ["CHAIN=ethereum"], repo: "app-ethereum" },
};

const run = (command: string, args: string[], cwd?: string) => execFileSync(command, args, { cwd, stdio: "inherit" });

mkdirSync(APPS_DIR, { recursive: true });
for (const [app, { commit, options, repo }] of Object.entries(APPS)) {
  const source = createTempFolder(app);
  try {
    run("git", ["init", "-q"], source);
    run("git", ["fetch", "-q", "--depth", "1", `https://github.com/LedgerHQ/${repo}`, commit], source);
    run("git", ["checkout", "-q", "FETCH_HEAD"], source);
    if (app === "ethereum")
      run("git", ["submodule", "update", "-q", "--init", "--depth", "1", "ethereum-plugin-sdk"], source);
    run("docker", ["run", "--rm", "-v", `${source}:/app`, BUILDER, "make", "-j", "TARGET=nanos2", ...options]);
    copyFileSync(join(source, "build/nanos2/bin/app.elf"), join(APPS_DIR, `${app}.elf`));
  } finally {
    removeFolder(source);
  }
}
