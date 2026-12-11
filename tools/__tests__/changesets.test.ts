import { describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

const changesetDir = join(import.meta.dir, "..", "..", ".changeset");

function isIgnored(pkg: string, ignore: string[]) {
  return ignore.some((pattern) => (pattern.endsWith("/*") ? pkg.startsWith(pattern.slice(0, -1)) : pkg === pattern));
}

function packagesIn(changeset: string) {
  const frontmatter = changeset.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  return [...frontmatter.matchAll(/^["']?([^"':]+)["']?\s*:/gm)].map(([, name]) => name?.trim() ?? "");
}

// A changeset that names only ignored packages versions nothing, so the Release
// workflow's version step makes no commit and fails to open its PR.
describe("pending changesets", () => {
  test("each names at least one package that changesets will release", async () => {
    const { ignore = [] } = (await Bun.file(join(changesetDir, "config.json")).json()) as { ignore?: string[] };
    const files = (await readdir(changesetDir)).filter((file) => file.endsWith(".md") && file !== "README.md");

    const inert: string[] = [];
    for (const file of files) {
      const packages = packagesIn(await Bun.file(join(changesetDir, file)).text());
      if (packages.length > 0 && packages.every((pkg) => isIgnored(pkg, ignore))) inert.push(file);
    }

    expect(inert).toEqual([]);
  });

  test("the parser and ignore matching see an ignored-only changeset", () => {
    expect(packagesIn('---\n"@swapkit/ui": patch\n---\n\nText')).toEqual(["@swapkit/ui"]);
    expect(isIgnored("@swapkit/ui", ["@internal/*", "@swapkit/ui"])).toBe(true);
    expect(isIgnored("@internal/tools-builder", ["@internal/*"])).toBe(true);
    expect(isIgnored("@swapkit/wallets", ["@internal/*", "@swapkit/ui"])).toBe(false);
  });
});
