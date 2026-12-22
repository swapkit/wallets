// Points every @swapkit SDK package of this workspace at a local SDK checkout, for unreleased SDK changes.
// Usage: bun tools/e2e/link-local-sdk.ts <path to a built swapkit/sdk checkout>
// Undo: git checkout package.json bun.lock && bun install
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const sdkDir = process.argv[2] && resolve(process.argv[2]);
if (!sdkDir) throw new Error("Usage: bun tools/e2e/link-local-sdk.ts <sdk checkout>");

const root = resolve(import.meta.dir, "../..");
const tarballs = join(root, "node_modules", ".local-sdk");
mkdirSync(tarballs, { recursive: true });

// Tarballs rather than symlinks: packed packages resolve their own dependencies and get pre-bundled by Vite like npm ones
const overrides: Record<string, string> = {};
for (const dir of readdirSync(join(sdkDir, "packages"))) {
  const pkgDir = join(sdkDir, "packages", dir);
  const pkg = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
  if (pkg.private || !pkg.name?.startsWith("@swapkit/")) continue;

  const file = execFileSync("bun", ["pm", "pack", "--quiet", "--destination", tarballs], { cwd: pkgDir })
    .toString()
    .trim()
    .split("\n")
    .at(-1);
  if (!file) throw new Error(`Nothing packed for ${pkg.name}`);

  // Bun reuses an installed tarball with the same name, so a rebuilt package needs a new one
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 12);
  const linked = file.replace(/\.tgz$/, `-${hash}.tgz`);
  renameSync(file, linked);
  overrides[pkg.name] = `file:${linked}`;
}

const manifestPath = join(root, "package.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.overrides = { ...manifest.overrides, ...overrides };
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
execFileSync("bun", ["install"], { cwd: root, stdio: "inherit" });

console.info(`Linked ${Object.keys(overrides).join(", ")} from ${sdkDir}. Do not commit package.json or bun.lock.`);
