// tools/github-releases.ts
//
// Makes sure every public package version that is on npm has its git tag
// (`@swapkit/ui@0.33.0`) and GitHub release, as changesets/action used to
// create them when releases were published from develop. The release is named
// by the tag, carries the version's CHANGELOG.md section as notes, and is
// marked prerelease for prerelease versions.
//
// The Release workflow runs it on every push to main, after the publish job
// whether that ran, failed or was skipped. It works from what npm actually
// holds rather than from what the publish job meant to publish, and creates
// only what is missing, so a rerun repairs a partly failed publish, tag push or
// release.
//
// A tag is created only for a version this run published (PUBLISHED_PACKAGES,
// the publish job's output), at HEAD: the commit that was built and published.
// A later run can't know that commit, so it reports any other missing tag
// instead of tagging its own commit; rerun the run that published the version
// (a rerun keeps its commit and its publish output). Releases are created for
// any tag that exists.

import { join } from "node:path";
import { $, Glob } from "bun";
import { versionSection } from "./changelog";
import { type Pkg, unpublished } from "./unpublished-packages";

export type Ops = {
  unpublished(pkgs: Pkg[]): Promise<Pkg[]>;
  remoteTagExists(tag: string): Promise<boolean>;
  createTag(tag: string): Promise<void>;
  releaseExists(tag: string): Promise<boolean>;
  createRelease(args: string[]): Promise<void>;
};

type Local = Pkg & { changelog: string };

async function publicPackages(root: string): Promise<Local[]> {
  const pkgs: Local[] = [];
  for await (const file of new Glob("*/package.json").scan(join(root, "packages"))) {
    const { name, version, private: isPrivate } = await Bun.file(join(root, "packages", file)).json();
    if (isPrivate || !name || !version) continue;
    pkgs.push({ changelog: join(root, "packages", file.replace(/package\.json$/, "CHANGELOG.md")), name, version });
  }
  if (pkgs.length === 0) throw new Error(`no publishable packages under ${join(root, "packages")}`);
  return pkgs.sort((a, b) => a.name.localeCompare(b.name));
}

async function releaseArgs(pkg: Local, tag: string): Promise<string[]> {
  const file = Bun.file(pkg.changelog);
  if (!(await file.exists())) throw new Error(`${pkg.name} has no CHANGELOG.md`);
  const notes = versionSection(await file.text(), pkg.version);
  const args = ["gh", "release", "create", tag, "--verify-tag", "--title", tag, "--notes", notes];
  if (pkg.version.includes("-")) args.push("--prerelease");
  return args;
}

// One package's failure doesn't stop the others; all failures are reported at
// the end. A package whose notes can't be read gets neither tag nor release.
export async function reconcileReleases(root: string, ops: Ops, publishedHere: Pkg[]): Promise<void> {
  const pkgs = await publicPackages(root);
  const mayTag = new Set(publishedHere.map((p) => `${p.name}@${p.version}`));

  const failures: string[] = [];
  for (const pkg of pkgs) {
    const tag = `${pkg.name}@${pkg.version}`;
    try {
      if ((await ops.unpublished([pkg])).length > 0) continue;
      const hasTag = await ops.remoteTagExists(tag);
      const hasRelease = await ops.releaseExists(tag);
      if (hasTag && hasRelease) continue;
      if (!hasTag && !mayTag.has(tag)) {
        throw new Error("tag missing and this run didn't publish it; rerun the run that published it");
      }
      const args = await releaseArgs(pkg, tag);
      if (!hasTag) await ops.createTag(tag);
      if (!hasRelease) await ops.createRelease(args);
    } catch (e) {
      failures.push(`${tag}: ${(e as Error).message}`);
    }
  }
  if (failures.length > 0) {
    throw new Error(`${failures.length} of ${pkgs.length} packages failed:\n${failures.join("\n")}`);
  }
}

const gitOps: Ops = {
  createRelease: async (args) => {
    await $`${args}`;
  },
  createTag: async (tag) => {
    await $`git tag -a ${tag} -m ${tag} HEAD`;
    await $`git push origin ${`refs/tags/${tag}`}`;
  },
  releaseExists: async (tag) => {
    const res = await $`gh release view ${tag} --json tagName`.nothrow().quiet();
    if (res.exitCode === 0) return true;
    if (res.stderr.toString().includes("release not found")) return false;
    throw new Error(`gh release view ${tag} failed: ${res.stderr.toString().trim()}`);
  },
  remoteTagExists: async (tag) => (await $`git ls-remote --tags origin ${`refs/tags/${tag}`}`.text()).trim().length > 0,
  unpublished: (pkgs) => unpublished(pkgs),
};

if (import.meta.main) {
  await reconcileReleases(process.cwd(), gitOps, JSON.parse(process.env.PUBLISHED_PACKAGES || "[]") as Pkg[]);
}
