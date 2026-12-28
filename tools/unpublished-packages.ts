// tools/unpublished-packages.ts
//
// Lists the public packages whose version in packages/*/package.json is not on
// npm yet. The Release workflow runs it on every push to develop, and starts its
// npm publish job (which waits for a reviewer in the npm-publish environment)
// only when the list is not empty, so ordinary merges don't ask anyone.
//
// Prints the list as JSON. Under GitHub Actions it also writes `any=true|false`
// and `packages=<json>` to $GITHUB_OUTPUT. A registry answer other than 200 or
// 404 fails the run rather than guessing.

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

export async function unpublished(pkgs: Pkg[], fetchFn: typeof fetch = fetch): Promise<Pkg[]> {
  const missing: Pkg[] = [];
  for (const pkg of pkgs) {
    // npm's documented form for scoped names: @scope%2Fname.
    const url = `${REGISTRY}/${pkg.name.replace("/", "%2F")}/${encodeURIComponent(pkg.version)}`;
    const res = await fetchFn(url, { headers: { accept: "application/json" } });
    if (res.status === 404) missing.push(pkg);
    else if (res.status !== 200) throw new Error(`${url} answered ${res.status}`);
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
