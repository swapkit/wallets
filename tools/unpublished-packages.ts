// tools/unpublished-packages.ts
//
// Lists the public packages whose version in packages/*/package.json is not on
// npm yet. The Release workflow runs it on every push to main, and starts its
// npm publish job (which waits for a reviewer in the npm-publish environment)
// only when the list is not empty, so ordinary promotions don't ask anyone.
//
// Prints the list as JSON. Under GitHub Actions it also writes `any=true|false`
// and `packages=<json>` to $GITHUB_OUTPUT. A server error or network failure is
// retried twice (1s, then 2s later); any other answer than 200 or 404, or a third
// failure, fails the run rather than guessing.

import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { Glob } from "bun";

const REGISTRY = "https://registry.npmjs.org";

export type Pkg = { name: string; version: string };

export async function listPackages(root: string): Promise<Pkg[]> {
  const pkgs: Pkg[] = [];
  for await (const file of new Glob("*/package.json").scan(join(root, "packages"))) {
    const { name, version, private: isPrivate } = await Bun.file(join(root, "packages", file)).json();
    if (!isPrivate && name && version) pkgs.push({ name, version });
  }
  if (pkgs.length === 0) throw new Error(`no publishable packages under ${join(root, "packages")}`);
  return pkgs.sort((a, b) => a.name.localeCompare(b.name));
}

const ATTEMPTS = 3;

async function registryStatus(url: string, fetchFn: typeof fetch, sleep: (ms: number) => Promise<void>) {
  let problem = "";
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    if (attempt > 1) await sleep(1000 * 2 ** (attempt - 2));
    try {
      const { status } = await fetchFn(url, { headers: { accept: "application/json" } });
      if (status < 500) return status;
      problem = `answered ${status}`;
    } catch (e) {
      problem = `failed: ${(e as Error).message}`;
    }
  }
  throw new Error(`${url} ${problem} (${ATTEMPTS} attempts)`);
}

export async function unpublished(
  pkgs: Pkg[],
  fetchFn: typeof fetch = fetch,
  sleep: (ms: number) => Promise<void> = (ms) => Bun.sleep(ms),
): Promise<Pkg[]> {
  const missing: Pkg[] = [];
  for (const pkg of pkgs) {
    // npm's documented form for scoped names: @scope%2Fname.
    const url = `${REGISTRY}/${pkg.name.replace("/", "%2F")}/${encodeURIComponent(pkg.version)}`;
    const status = await registryStatus(url, fetchFn, sleep);
    if (status === 404) missing.push(pkg);
    else if (status !== 200) throw new Error(`${url} answered ${status}`);
  }
  return missing;
}

if (import.meta.main) {
  const missing = await unpublished(await listPackages(process.cwd()));
  console.log(JSON.stringify(missing));
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `any=${missing.length > 0}\npackages=${JSON.stringify(missing)}\n`);
  }
}
