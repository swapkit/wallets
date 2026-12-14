import { describe, expect, test } from "bun:test";
import { AssetValue, Chain, WalletOption } from "@swapkit/helpers";

import { canSendMax, getSweepReceiveAmount } from "../send-max";

const eth = (value: string) => AssetValue.from({ chain: Chain.Ethereum, value });
const usdt = AssetValue.from({ asset: "ETH.USDT-0XDAC17F958D2EE523A2206206994597C13D831EC7", value: "10" });
const native = (chain: Chain) => AssetValue.from({ chain, value: "1" });

describe("canSendMax", () => {
  test("always offers Max for tokens, whatever the wallet", () => {
    expect(canSendMax({ balance: usdt, walletType: WalletOption.METAMASK })).toBe(true);
    expect(canSendMax({ balance: usdt, walletType: null })).toBe(true);
  });

  test("offers a gas-asset Max only for wallets that sign through the SDK toolbox", () => {
    expect(canSendMax({ balance: eth("1"), walletType: WalletOption.KEYSTORE })).toBe(true);
    expect(canSendMax({ balance: eth("1"), walletType: WalletOption.PASSKEYS })).toBe(true);
    expect(canSendMax({ balance: native(Chain.Bitcoin), walletType: WalletOption.LEDGER })).toBe(true);
    expect(canSendMax({ balance: native(Chain.Litecoin), walletType: WalletOption.TREZOR })).toBe(true);
    expect(canSendMax({ balance: eth("1"), walletType: WalletOption.METAMASK })).toBe(true);
    expect(canSendMax({ balance: native(Chain.Solana), walletType: WalletOption.PHANTOM })).toBe(false);
    expect(canSendMax({ balance: eth("1"), walletType: WalletOption.WALLETCONNECT })).toBe(false);
    expect(canSendMax({ balance: eth("1"), walletType: null })).toBe(false);
  });

  test("skips gas assets on chains whose toolbox can't sweep", () => {
    expect(canSendMax({ balance: native(Chain.Aleo), walletType: WalletOption.KEYSTORE })).toBe(false);
    expect(canSendMax({ balance: native(Chain.Chainflip), walletType: WalletOption.KEYSTORE })).toBe(false);
  });
});

describe("getSweepReceiveAmount", () => {
  test("subtracts the estimated fee from the swept balance", () => {
    expect(getSweepReceiveAmount({ amount: eth("1"), fee: eth("0.01") })?.getValue("string")).toBe("0.99");
  });

  test("has no estimate without a fee or when the fee eats the balance", () => {
    expect(getSweepReceiveAmount({ amount: eth("1"), fee: null })).toBeNull();
    expect(getSweepReceiveAmount({ amount: eth("1"), fee: eth("0") })).toBeNull();
    expect(getSweepReceiveAmount({ amount: eth("0.01"), fee: eth("0.01") })).toBeNull();
  });
});
