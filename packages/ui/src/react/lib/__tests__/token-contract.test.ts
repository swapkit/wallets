import { describe, expect, test } from "bun:test";
import { AssetValue } from "@swapkit/helpers";

import { getDisplayContractAddress } from "../token-contract";

const contractOf = (asset: string) => getDisplayContractAddress(AssetValue.from({ asset }));

describe("getDisplayContractAddress", () => {
  test("returns the contract for EVM and Solana tokens", () => {
    expect(contractOf("ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48")).toBe(
      "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    );
    expect(contractOf("SOL.USDC-EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe(
      "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    );
  });

  test("hides suffixes that are not a contract on that chain", () => {
    expect(contractOf("ETH.ETH")).toBeUndefined();
    expect(contractOf("SUI.SUI-0x2::sui::SUI")).toBeUndefined();
    expect(contractOf("HYPE.USDC-USDC:0x6d1e7cde53ba9467b783cb7c530ce054")).toBeUndefined();
    expect(contractOf("ETH/USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48")).toBeUndefined();
  });
});
