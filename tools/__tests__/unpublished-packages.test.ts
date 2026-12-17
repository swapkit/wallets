import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listPackages, unpublished } from "../unpublished-packages";

async function repoWith(packages: Record<string, object>) {
  const root = await mkdtemp(join(tmpdir(), "unpublished-"));
  for (const [dir, json] of Object.entries(packages)) {
    await mkdir(join(root, "packages", dir), { recursive: true });
    await writeFile(join(root, "packages", dir, "package.json"), JSON.stringify(json));
  }
  return root;
}

function registry(published: Record<string, string[]>, status?: number) {
  const calls: string[] = [];
  const fetchFn = (url: string | URL | Request) => {
    const u = String(url);
    calls.push(u);
    if (status) return Promise.resolve(new Response("", { status }));
    const [, name, version] = u.match(/^https:\/\/registry\.npmjs\.org\/(.+)\/([^/]+)$/) ?? [];
    const known = published[decodeURIComponent(name ?? "")] ?? [];
    return Promise.resolve(new Response("", { status: known.includes(version ?? "") ? 200 : 404 }));
  };
  return { calls, fetchFn: fetchFn as typeof fetch };
}

describe("listPackages", () => {
  test("reads each package's name and version and skips private ones", async () => {
    const root = await repoWith({
      sdk: { name: "@swapkit/sdk", version: "4.1.0" },
      ui: { name: "@swapkit/ui", private: true, version: "0.32.0" },
    });
    expect(await listPackages(root)).toEqual([{ name: "@swapkit/sdk", version: "4.1.0" }]);
  });

  test("fails when it finds no publishable package", async () => {
    const root = await repoWith({ ui: { name: "@swapkit/ui", private: true, version: "1.0.0" } });
    await expect(listPackages(root)).rejects.toThrow("no publishable packages");
  });
});

describe("unpublished", () => {
  const pkgs = [
    { name: "@swapkit/sdk", version: "4.1.0" },
    { name: "@swapkit/wallets", version: "4.2.0" },
  ];

  test("returns the versions npm doesn't have", async () => {
    const { fetchFn, calls } = registry({ "@swapkit/sdk": ["4.1.0"], "@swapkit/wallets": ["4.1.9"] });
    expect(await unpublished(pkgs, fetchFn)).toEqual([{ name: "@swapkit/wallets", version: "4.2.0" }]);
    expect(calls).toContain("https://registry.npmjs.org/@swapkit%2Fsdk/4.1.0");
  });

  test("returns nothing when every version is published", async () => {
    const { fetchFn } = registry({ "@swapkit/sdk": ["4.1.0"], "@swapkit/wallets": ["4.2.0"] });
    expect(await unpublished(pkgs, fetchFn)).toEqual([]);
  });

  test("fails on any registry answer other than found or not found", async () => {
    const { fetchFn } = registry({}, 503);
    await expect(unpublished(pkgs, fetchFn)).rejects.toThrow("503");
  });
});
