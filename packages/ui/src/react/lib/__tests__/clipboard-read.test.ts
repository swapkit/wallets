import { afterEach, describe, expect, test } from "bun:test";

import { canReadClipboard, readClipboardText } from "../clipboard-read";

const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");

function setClipboard(clipboard: unknown) {
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard } });
}

afterEach(() => {
  if (original) Object.defineProperty(globalThis, "navigator", original);
});

describe("readClipboardText", () => {
  test("returns the trimmed clipboard text", async () => {
    setClipboard({ readText: async () => "  cosmos1abc \n" });
    expect(canReadClipboard()).toBe(true);
    expect(await readClipboardText()).toBe("cosmos1abc");
  });

  test("returns an empty string for an empty clipboard", async () => {
    setClipboard({ readText: async () => "" });
    expect(await readClipboardText()).toBe("");
  });

  test("returns null when access is denied", async () => {
    setClipboard({ readText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) });
    expect(await readClipboardText()).toBeNull();
  });

  test("returns null without a clipboard API", async () => {
    setClipboard(undefined);
    expect(canReadClipboard()).toBe(false);
    expect(await readClipboardText()).toBeNull();
  });
});
