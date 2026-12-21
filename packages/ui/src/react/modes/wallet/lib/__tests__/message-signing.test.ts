import { describe, expect, test } from "bun:test";
import { Chain, MessageSignatureScheme, SwapKitError } from "@swapkit/helpers";

import { canSignMessages, getMessageScheme, getSignMessageErrorText, verifySignedMessage } from "../message-signing";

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

  test("offers signing on TON only through the wallet's signData", () => {
    const signData = async () => ({ domain: "app.swapkit.dev", signature: "signature", timestamp: 1 });
    expect(canSignMessages({ chain: Chain.Ton, signData })).toBe(true);
    expect(canSignMessages({ chain: Chain.Ton, signing: { message: true }, signMessage })).toBe(false);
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
    expect(await getMessageScheme(Chain.Ethereum, "0x0000000000000000000000000000000000000000")).toBe("eip191");
    expect(await getMessageScheme(Chain.Ton, "EQBuVfeIXD-R8aYsm8P9PT5s-CEdO83Oy90Ppccw3mlJQ3TB")).toBe("tonSignData");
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
    expect(getSignMessageErrorText(new Error("boom"))).toBe("Your wallet couldn’t sign the message. Try again.");
  });
});
