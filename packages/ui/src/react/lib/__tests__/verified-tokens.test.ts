import { describe, expect, test } from "bun:test";

import { collectVerifiedTokens } from "../verified-tokens";

describe("collectVerifiedTokens", () => {
  test("names a token with the name most providers agree on", () => {
    const { names, verified } = collectVerifiedTokens([
      { tokens: [{ identifier: "BTC.BTC", isVerified: true, name: "Alpen Bridged Bitcoin (Alpen)" }] },
      { tokens: [{ identifier: "BTC.BTC", isVerified: true, name: "Bitcoin" }] },
      { tokens: [{ identifier: "BTC.BTC", isVerified: true, name: "Bitcoin" }] },
    ]);

    expect(names.get("btc.btc")).toBe("Bitcoin");
    expect(verified.has("btc.btc")).toBe(true);
  });

  test("ignores tokens that are not verified", () => {
    const { names, verified } = collectVerifiedTokens([
      { tokens: [{ identifier: "BASE.PEPE-0x1111111111111111111111111111111111111111", name: "Pepe" }] },
    ]);

    expect(verified.size).toBe(0);
    expect(names.size).toBe(0);
  });
});
