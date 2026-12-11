import { describe, expect, test } from "bun:test";
import { Chain, FeeOption } from "@swapkit/helpers";

import { getSendFeeOptions, hasFeePriority } from "../send-fee-priority";

describe("hasFeePriority", () => {
  test("offers a priority on chains whose fee scales with it", () => {
    for (const chain of [
      Chain.Ethereum,
      Chain.Arbitrum,
      Chain.Base,
      Chain.Bitcoin,
      Chain.BitcoinCash,
      Chain.Dogecoin,
      Chain.Cosmos,
      Chain.Kujira,
      Chain.Solana,
    ]) {
      expect(hasFeePriority(chain)).toBe(true);
    }
  });

  test("keeps a fixed fee where the SDK ignores the priority", () => {
    for (const chain of [
      Chain.Zcash,
      Chain.Noble,
      Chain.THORChain,
      Chain.Maya,
      Chain.Near,
      Chain.Starknet,
      Chain.Aleo,
      Chain.Ripple,
      Chain.Tron,
    ]) {
      expect(hasFeePriority(chain)).toBe(false);
    }
  });
});

describe("getSendFeeOptions", () => {
  test("estimates every priority only where it matters", () => {
    expect(getSendFeeOptions(Chain.Ethereum)).toEqual([FeeOption.Average, FeeOption.Fast, FeeOption.Fastest]);
    expect(getSendFeeOptions(Chain.Solana)).toEqual([FeeOption.Average, FeeOption.Fast, FeeOption.Fastest]);
    expect(getSendFeeOptions(Chain.Near)).toEqual([FeeOption.Average]);
  });
});
