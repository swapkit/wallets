import { describe, expect, test } from "bun:test";
import { AssetValue } from "@swapkit/helpers";

import { collectVerifiedTokens, getTokenName, isVerifiedAsset, verifiedTokenKey } from "../verified-tokens";

const EURC = "0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c";
const ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";

const { names, verified } = collectVerifiedTokens([
  { identifier: `ETH.EURC-${EURC}`, isVerified: true, name: "EURC" },
  { identifier: `XLM.USDC-${ISSUER}`, isVerified: true, name: "USDC" },
  { identifier: "BASE.PEPE-0x1111111111111111111111111111111111111111", name: "Pepe" },
]);
const isVerified = (asset: string) => isVerifiedAsset(verified, AssetValue.from({ asset }));

describe("verified tokens", () => {
  test("a verified contract keeps its badge and name under another ticker", () => {
    expect(isVerified(`ETH.EUROC-${EURC}`)).toBe(true);
    expect(getTokenName(names, AssetValue.from({ asset: `ETH.EUROC-${EURC}` }))).toBe("EURC");
  });

  test("a look-alike gets no badge", () => {
    expect(isVerified("ETH.EURC-0x1111111111111111111111111111111111111111")).toBe(false);
    expect(isVerified(`BASE.EURC-${EURC}`)).toBe(false);
    expect(isVerified(`XLM.FAKE-${ISSUER}`)).toBe(false);
    expect(isVerified("BASE.PEPE-0x1111111111111111111111111111111111111111")).toBe(false);
  });

  test("Solana addresses that only differ in case are different tokens, EVM ones are the same", () => {
    const mint = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    expect(verifiedTokenKey(`SOL.USDC-${mint}`)).not.toBe(verifiedTokenKey(`SOL.USDC-${mint.toLowerCase()}`));
    expect(verifiedTokenKey(`ETH.EURC-${EURC}`)).toBe(verifiedTokenKey(`ETH.EURC-${EURC.toLowerCase()}`));
  });
});
