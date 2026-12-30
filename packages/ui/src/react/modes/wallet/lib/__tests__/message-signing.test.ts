import { afterEach, describe, expect, test } from "bun:test";
import { Chain, MessageSignatureScheme, SwapKitError, WalletOption } from "@swapkit/helpers";

import {
  canSignMessages,
  getMessageScheme,
  getSignMessageErrorText,
  getUncheckedText,
  signWithWallet,
  verifySignedMessage,
} from "../message-signing";

const signMessage = async () => "signature";

describe("canSignMessages", () => {
  test("offers signing on EVM whenever the wallet can sign text", () => {
    expect(canSignMessages({ chain: Chain.Ethereum, signMessage })).toBe(true);
    expect(canSignMessages({ chain: Chain.Ethereum })).toBe(false);
  });

  test("requires the declared message capability on every other chain", () => {
    expect(canSignMessages({ chain: Chain.Bitcoin, signing: { message: true }, signMessage })).toBe(true);
    expect(canSignMessages({ chain: Chain.Bitcoin, signing: { direct: true }, signMessage })).toBe(false);
    expect(canSignMessages({ chain: Chain.Tron, signing: { message: true } })).toBe(false);
    expect(canSignMessages(undefined)).toBe(false);
  });

  test("offers TON and Cardano signing on the keystore and on wallets that declare it, NEAR on the keystore only", () => {
    const signing = { message: true };
    expect(canSignMessages({ chain: Chain.Ton, signMessage, walletType: WalletOption.KEYSTORE })).toBe(true);
    expect(canSignMessages({ chain: Chain.Ton, signMessage, walletType: WalletOption.OKX })).toBe(false);
    expect(canSignMessages({ chain: Chain.Ton, signing, signMessage, walletType: WalletOption.ONEKEY })).toBe(true);
    expect(canSignMessages({ chain: Chain.Ton, signing, walletType: WalletOption.ONEKEY })).toBe(false);
    expect(canSignMessages({ chain: Chain.Cardano, signing, signMessage, walletType: WalletOption.OKX })).toBe(true);
    expect(canSignMessages({ chain: Chain.Cardano, signMessage, walletType: WalletOption.CIP30 })).toBe(false);
    expect(canSignMessages({ chain: Chain.Near, signing, signMessage, walletType: WalletOption.OKX })).toBe(false);
    expect(canSignMessages({ chain: Chain.Near, signMessage, walletType: WalletOption.KEYSTORE })).toBe(false);
  });
});

describe("getMessageScheme", () => {
  test("picks the scheme each address signs with", async () => {
    expect(await getMessageScheme(Chain.Bitcoin, "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq")).toBe(
      MessageSignatureScheme.BIP137,
    );
    expect(
      await getMessageScheme(Chain.Bitcoin, "bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297"),
    ).toBe(MessageSignatureScheme.BIP322);
    expect(await getMessageScheme(Chain.Tron, "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t")).toBe(
      MessageSignatureScheme.TIP191,
    );
    expect(await getMessageScheme(Chain.Zcash, "t1UYsZVJkLPeMjxEtACvSxfWuNmddpWfxzs")).toBe(
      MessageSignatureScheme.BIP137,
    );
    expect(await getMessageScheme(Chain.Sui, "0x2")).toBe(MessageSignatureScheme.SuiPersonalMessage);
    expect(await getMessageScheme(Chain.Ton, "EQ")).toBe("tonConnect");
    expect(await getMessageScheme(Chain.Cardano, "addr1")).toBe("cip8");
    expect(await getMessageScheme(Chain.Near, "alice.near")).toBe("nep413");
    expect(await getMessageScheme(Chain.Ethereum, "0x0000000000000000000000000000000000000000")).toBe("eip191");
    expect(await getMessageScheme(Chain.Cosmos, "cosmos1")).toBeUndefined();
  });
});

describe("verifySignedMessage", () => {
  test("rejects a malformed signature instead of throwing", async () => {
    const params = { address: "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq", message: "hello", signature: "not-a-sig" };
    expect(await verifySignedMessage({ ...params, chain: Chain.Bitcoin })).toEqual({
      scheme: MessageSignatureScheme.BIP137,
      valid: false,
    });
  });

  test("accepts a Sui wallet signature for its own address and message only", async () => {
    const params = {
      address: "0xb8282cb919d560e139cdee068087fd7a6255aa9beb03c0721b3d96c34ea46bc3",
      chain: Chain.Sui,
      message: "Holaa",
      signature:
        "AMp+IjDv9ECLd9XVN80BtpfMFlaNy4bgwFO0UQE2ePjfGjfb+jqy8ubZ1oOlJvItBp53mVQXhf063lp5MJCpSQHYY6wOldT1Jpc6aHc06E32yNIi4fijgJm/hoXnjwZOPQ==",
    };
    const scheme = MessageSignatureScheme.SuiPersonalMessage;

    expect(await verifySignedMessage(params)).toEqual({ scheme, valid: true });
    expect(await verifySignedMessage({ ...params, message: "Hola" })).toEqual({ scheme, valid: false });
  });
});

describe("TON wallets that were never used", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("verify with the state init shown after signing, and stay unchecked without it when no node answers", async () => {
    const { getTONToolbox } = await import("@swapkit/toolboxes/ton");
    const phrase = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
    const { signMessage } = getTONToolbox({ phrase });
    const wallet = {
      chain: Chain.Ton,
      signMessage: (message: string) => signMessage?.(message, { domain: "app.example" }) ?? Promise.reject(),
      walletType: WalletOption.KEYSTORE,
    };

    const signed = await signWithWallet(wallet, "hello");
    const params = { ...signed, address: await getTONToolbox({ phrase }).getAddress(), chain: Chain.Ton };

    expect(await verifySignedMessage({ ...params, message: "hello" })).toEqual({ scheme: "tonConnect", valid: true });
    expect(await verifySignedMessage({ ...params, message: "bye" })).toEqual({ scheme: "tonConnect", valid: false });

    globalThis.fetch = (() => Promise.reject(new TypeError("Failed to fetch"))) as unknown as typeof fetch;
    const { walletStateInit: _, ...fields } = params.fields ?? {};
    expect(await verifySignedMessage({ ...params, fields, message: "hello" })).toEqual({
      scheme: "tonConnect",
      valid: undefined,
    });
    expect(getUncheckedText(Chain.Ton, fields)).toContain("wallet state init");
    expect(getUncheckedText(Chain.Ton, params.fields)).not.toContain("wallet state init");
  });
});

describe("getSignMessageErrorText", () => {
  test("turns wallet errors into short messages instead of raw error data", () => {
    const transport = new SwapKitError({
      errorKey: "wallet_ledger_transport_error",
      info: { message: "Ledger UNKNOWN_ERROR (0x6a8c)", statusWord: "6a8c" },
    });
    const signByHash = new SwapKitError(
      { errorKey: "wallet_ledger_signing_error", info: { message: "Turn on 'Sign by hash' in the Tron app" } },
      transport,
    );

    expect(getSignMessageErrorText(signByHash)).toBe("Turn on 'Sign by hash' in the Tron app");
    expect(getSignMessageErrorText(transport)).toStartWith("Your Ledger couldn’t sign the message.");
    expect(getSignMessageErrorText(new Error("User rejected the request"))).toBe(
      "You rejected the signature in your wallet.",
    );
    expect(getSignMessageErrorText(new SwapKitError("helpers_chain_rpc_connection_failed"))).toStartWith(
      "Your wallet signed the message, but",
    );
    expect(getSignMessageErrorText(new Error("boom"))).toBe("Your wallet couldn’t sign the message. Try again.");
  });
});
