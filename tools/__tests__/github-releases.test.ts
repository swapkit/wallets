import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { versionSection } from "../changelog";
import { type Ops, reconcileReleases } from "../github-releases";
import type { Pkg } from "../unpublished-packages";

const CHANGELOG = `# @swapkit/ui

## 0.33.0

### Minor Changes

- New balances event

## 0.32.1

### Patch Changes

- Fix

## 0.3.0

- Old
`;

describe("versionSection", () => {
  test("returns the body under the version's heading, up to the next version", () => {
    expect(versionSection(CHANGELOG, "0.33.0")).toBe("### Minor Changes\n\n- New balances event");
  });

  test("reads the last section up to the end of the file", () => {
    expect(versionSection(CHANGELOG, "0.3.0")).toBe("- Old");
  });

  test("matches the version exactly, not as a prefix", () => {
    expect(() => versionSection(CHANGELOG, "0.3")).toThrow("no ## 0.3 section");
    expect(() => versionSection(CHANGELOG, "0.32.10")).toThrow("no ## 0.32.10 section");
  });
});

type Spec = { name: string; version: string; changelog?: string; private?: boolean };

async function repoWith(packages: Record<string, Spec>) {
  const root = await mkdtemp(join(tmpdir(), "gh-releases-"));
  for (const [dir, { changelog, ...json }] of Object.entries(packages)) {
    await mkdir(join(root, "packages", dir), { recursive: true });
    await writeFile(join(root, "packages", dir, "package.json"), JSON.stringify(json));
    if (changelog !== undefined) await writeFile(join(root, "packages", dir, "CHANGELOG.md"), changelog);
  }
  return root;
}

// In-memory npm, remote tags and releases; records every write.
function world({
  onNpm = [] as string[],
  tags = [] as string[],
  releases = [] as string[],
  failRelease = "" as string,
  failNpm = "" as string,
} = {}) {
  const writes: string[] = [];
  const ops: Ops = {
    createRelease: (args) => {
      const tag = args[3] ?? "";
      if (tag === failRelease) return Promise.reject(new Error(`gh failed for ${tag}`));
      releases.push(tag);
      writes.push(`release ${args.join(" ")}`);
      return Promise.resolve();
    },
    createTag: (tag) => {
      tags.push(tag);
      writes.push(`tag ${tag}`);
      return Promise.resolve();
    },
    releaseExists: (tag) => Promise.resolve(releases.includes(tag)),
    remoteTagExists: (tag) => Promise.resolve(tags.includes(tag)),
    unpublished: (pkgs: Pkg[]) =>
      pkgs.some((p) => p.name === failNpm)
        ? Promise.reject(new Error("registry answered 500"))
        : Promise.resolve(pkgs.filter((p) => !onNpm.includes(`${p.name}@${p.version}`))),
  };
  return { ops, writes };
}

// The packages the run's publish job published, as `name@version` strings.
function here(...tags: string[]): Pkg[] {
  return tags.map((t) => ({ name: t.slice(0, t.lastIndexOf("@")), version: t.slice(t.lastIndexOf("@") + 1) }));
}

const UI = { changelog: CHANGELOG, name: "@swapkit/ui", version: "0.33.0" };
const WALLETS = { changelog: "# @swapkit/wallets\n\n## 7.1.1\n\n- Fix\n", name: "@swapkit/wallets", version: "7.1.1" };

describe("reconcileReleases", () => {
  test("tags and releases each version that is on npm", async () => {
    const root = await repoWith({ ui: UI, wallets: WALLETS });
    const { ops, writes } = world({ onNpm: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"] });

    await reconcileReleases(root, ops, here("@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"));

    expect(writes).toEqual([
      "tag @swapkit/ui@0.33.0",
      "release gh release create @swapkit/ui@0.33.0 --verify-tag --title @swapkit/ui@0.33.0 --notes ### Minor Changes\n\n- New balances event",
      "tag @swapkit/wallets@7.1.1",
      "release gh release create @swapkit/wallets@7.1.1 --verify-tag --title @swapkit/wallets@7.1.1 --notes - Fix",
    ]);
  });

  test("skips versions not on npm, so a partly failed publish still tags what did publish", async () => {
    const root = await repoWith({ ui: UI, wallets: WALLETS });
    const { ops, writes } = world({ onNpm: ["@swapkit/ui@0.33.0"] });

    await reconcileReleases(root, ops, here("@swapkit/ui@0.33.0"));

    expect(writes.some((w) => w.includes("@swapkit/wallets"))).toBe(false);
    expect(writes.filter((w) => w.includes("@swapkit/ui@0.33.0"))).toHaveLength(2);
  });

  test("only creates what is missing, so a rerun resumes", async () => {
    const root = await repoWith({ ui: UI, wallets: WALLETS });
    const { ops, writes } = world({
      onNpm: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"],
      releases: ["@swapkit/ui@0.33.0"],
      tags: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"],
    });

    await reconcileReleases(root, ops, here());

    expect(writes).toEqual([
      "release gh release create @swapkit/wallets@7.1.1 --verify-tag --title @swapkit/wallets@7.1.1 --notes - Fix",
    ]);
  });

  test("does nothing when everything is already tagged and released", async () => {
    const root = await repoWith({ ui: UI });
    const { ops, writes } = world({
      onNpm: ["@swapkit/ui@0.33.0"],
      releases: ["@swapkit/ui@0.33.0"],
      tags: ["@swapkit/ui@0.33.0"],
    });

    await reconcileReleases(root, ops, here());

    expect(writes).toEqual([]);
  });

  test("marks prerelease versions as prereleases", async () => {
    const root = await repoWith({
      ui: { changelog: "# @swapkit/ui\n\n## 1.0.0-beta.1\n\n- Beta\n", name: "@swapkit/ui", version: "1.0.0-beta.1" },
    });
    const { ops, writes } = world({ onNpm: ["@swapkit/ui@1.0.0-beta.1"] });

    await reconcileReleases(root, ops, here("@swapkit/ui@1.0.0-beta.1"));

    expect(writes[1]).toEndWith("--prerelease");
  });

  test("ignores private packages", async () => {
    const root = await repoWith({ internal: { name: "@internal/x", private: true, version: "1.0.0" }, ui: UI });
    const { ops, writes } = world({ onNpm: ["@swapkit/ui@0.33.0", "@internal/x@1.0.0"] });

    await reconcileReleases(root, ops, here("@swapkit/ui@0.33.0"));

    expect(writes.some((w) => w.includes("@internal/x"))).toBe(false);
  });

  test("a package without its changelog section gets neither tag nor release, and the others still do", async () => {
    const root = await repoWith({
      ui: UI,
      wallets: { changelog: "# @swapkit/wallets\n", name: "@swapkit/wallets", version: "7.1.1" },
    });
    const { ops, writes } = world({ onNpm: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"] });

    await expect(reconcileReleases(root, ops, here("@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"))).rejects.toThrow(
      "@swapkit/wallets@7.1.1: no ## 7.1.1 section",
    );
    expect(writes.some((w) => w.includes("@swapkit/wallets"))).toBe(false);
    expect(writes.filter((w) => w.includes("@swapkit/ui@0.33.0"))).toHaveLength(2);
  });

  test("doesn't read the changelog of a package that is already tagged and released", async () => {
    const root = await repoWith({
      ui: { changelog: "# @swapkit/ui\n", name: "@swapkit/ui", version: "0.33.0" },
      wallets: WALLETS,
    });
    const { ops, writes } = world({
      onNpm: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"],
      releases: ["@swapkit/ui@0.33.0"],
      tags: ["@swapkit/ui@0.33.0"],
    });

    await reconcileReleases(root, ops, here("@swapkit/wallets@7.1.1"));

    expect(writes).toHaveLength(2);
  });

  test("keeps going after one release fails, then reports the failure", async () => {
    const root = await repoWith({ ui: UI, wallets: WALLETS });
    const { ops, writes } = world({
      failRelease: "@swapkit/ui@0.33.0",
      onNpm: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"],
    });

    await expect(reconcileReleases(root, ops, here("@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"))).rejects.toThrow(
      "1 of 2 packages failed",
    );
    expect(writes).toContain(
      "release gh release create @swapkit/wallets@7.1.1 --verify-tag --title @swapkit/wallets@7.1.1 --notes - Fix",
    );
  });

  test("reports a missing tag for a version this run didn't publish instead of tagging another commit", async () => {
    const root = await repoWith({ ui: UI, wallets: WALLETS });
    const { ops, writes } = world({
      onNpm: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"],
      tags: ["@swapkit/wallets@7.1.1"],
    });

    await expect(reconcileReleases(root, ops, here())).rejects.toThrow(
      "@swapkit/ui@0.33.0: tag missing and this run didn't publish it; rerun the run that published it",
    );
    expect(writes).toEqual([
      "release gh release create @swapkit/wallets@7.1.1 --verify-tag --title @swapkit/wallets@7.1.1 --notes - Fix",
    ]);
  });

  test("a registry error for one package doesn't stop the others", async () => {
    const root = await repoWith({ ui: UI, wallets: WALLETS });
    const { ops, writes } = world({ failNpm: "@swapkit/ui", onNpm: ["@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"] });

    await expect(reconcileReleases(root, ops, here("@swapkit/ui@0.33.0", "@swapkit/wallets@7.1.1"))).rejects.toThrow(
      "@swapkit/ui@0.33.0: registry answered 500",
    );
    expect(writes.filter((w) => w.includes("@swapkit/wallets@7.1.1"))).toHaveLength(2);
  });
});
