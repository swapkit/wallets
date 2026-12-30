import { describe, expect, test } from "bun:test";

import "@swapkit/wallets/register";

import { Chain, FeeOption, WalletOption } from "@swapkit/helpers";

import { getSendFeeOptions, hasFeePriority, walletSetsFee } from "../send-fee-priority";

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
      expect(hasFeePriority(chain, WalletOption.KEYSTORE)).toBe(true);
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
      expect(hasFeePriority(chain, WalletOption.KEYSTORE)).toBe(false);
    }
  });
});

describe("getSendFeeOptions", () => {
  test("estimates every priority only where it matters", () => {
    expect(getSendFeeOptions(Chain.Ethereum, WalletOption.KEYSTORE)).toEqual([
      FeeOption.Average,
      FeeOption.Fast,
      FeeOption.Fastest,
    ]);
    expect(getSendFeeOptions(Chain.Solana, WalletOption.KEYSTORE)).toEqual([
      FeeOption.Average,
      FeeOption.Fast,
      FeeOption.Fastest,
    ]);
    expect(getSendFeeOptions(Chain.Near, WalletOption.KEYSTORE)).toEqual([FeeOption.Average]);
  });
});

describe("walletSetsFee", () => {
  test("is true for wallets that price their own EVM transactions, and offers them no priority", () => {
    const { BITGET, KEEPKEY, KEEPKEY_BEX, KEYSTORE, LEDGER, LEDGER_WALLET_PROVIDER, METAMASK, TREZOR, WALLETCONNECT } =
      WalletOption;

    for (const wallet of [BITGET, KEEPKEY_BEX, LEDGER_WALLET_PROVIDER, METAMASK, WALLETCONNECT]) {
      expect(walletSetsFee(Chain.Avalanche, wallet)).toBe(true);
      expect(getSendFeeOptions(Chain.Avalanche, wallet)).toEqual([FeeOption.Average]);
      expect(walletSetsFee(Chain.Solana, wallet)).toBe(false);
    }
    for (const wallet of [KEEPKEY, KEYSTORE, LEDGER, TREZOR]) {
      expect(walletSetsFee(Chain.Avalanche, wallet)).toBe(false);
    }
  });
});
