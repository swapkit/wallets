import { describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildDefines } from "../defines";

describe("buildDefines", () => {
  test("defines the package version for the Sentry release name", () => {
    expect(buildDefines({ isDebug: false, version: "0.31.0" })).toEqual({
      __SWAPKIT_VERSION__: '"0.31.0"',
      "process.env.NODE_ENV": '"production"',
    });
  });

  test("uses the development NODE_ENV in debug builds", () => {
    expect(buildDefines({ isDebug: true, version: "1.2.3" })["process.env.NODE_ENV"]).toBe('"development"');
  });

  test("rejects a package.json without a version", () => {
    expect(() => buildDefines({ isDebug: false, version: undefined })).toThrow(/version/);
  });

  test("replaces __SWAPKIT_VERSION__ in built output", async () => {
    const dir = await mkdtemp(join(tmpdir(), "builder-defines-"));
    try {
      const entry = join(dir, "entry.ts");
      await Bun.write(
        entry,
        'declare const __SWAPKIT_VERSION__: string;\nexport const release = typeof __SWAPKIT_VERSION__ !== "undefined" ? __SWAPKIT_VERSION__ : "unset";\n',
      );
      const result = await Bun.build({
        define: buildDefines({ isDebug: false, version: "9.8.7" }),
        entrypoints: [entry],
      });
      const code = await result.outputs[0]?.text();
      expect(code).toContain('"9.8.7"');
      expect(code).not.toContain("__SWAPKIT_VERSION__");
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });
});
