import { describe, expect, test } from "bun:test";

import { isKnownLinkAsset } from "../use-link-asset-guard";

const USDC = "ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";

const lookups = ({ listed = false, inApi = false, fails = false } = {}) => ({
  existsInApi: async () => {
    if (fails) throw new Error("offline");
    return inApi;
  },
  isListed: async () => listed,
});

describe("isKnownLinkAsset", () => {
  test("lets natives through without looking them up", async () => {
    expect(await isKnownLinkAsset("BTC.BTC", lookups())).toBe(true);
  });

  test("accepts a token from our lists or from the API", async () => {
    expect(await isKnownLinkAsset(USDC, lookups({ listed: true }))).toBe(true);
    expect(await isKnownLinkAsset(USDC, lookups({ inApi: true }))).toBe(true);
  });

  test("rejects a token nobody knows, a malformed identifier and a failed lookup", async () => {
    expect(await isKnownLinkAsset(USDC, lookups())).toBe(false);
    expect(await isKnownLinkAsset("not-an-asset", lookups({ listed: true }))).toBe(false);
    expect(await isKnownLinkAsset(USDC, lookups({ fails: true }))).toBe(false);
  });
});
