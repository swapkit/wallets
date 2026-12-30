import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { Chain, SwapKitError, WalletOption } from "@swapkit/helpers";

import * as sentry from "../../../../sentry";
import { getSendErrorDetail, getSendFailure, reportSendError } from "../send-errors";

describe("getSendFailure", () => {
  const notSent = (text: string) => ({ header: "Not sent", text, title: "Payment not sent" });
  const generic = notSent("Something went wrong while sending.");
  const unconfirmed = {
    header: "Not confirmed",
    text: "It may have gone through. Check your wallet activity or the explorer before you try again.",
    title: "We couldn’t confirm the payment",
  };

  test("explains a balance shortfall from the error key or the message", () => {
    const shortfall = notSent("There isn’t enough balance to cover the amount and the network fee.");
    expect(getSendFailure(Object.assign(new Error("boom"), { errorKey: "toolbox_evm_insufficient_funds" }))).toEqual(
      shortfall,
    );
    expect(getSendFailure(new SwapKitError("toolbox_aleo_insufficient_fee_balance"))).toEqual(shortfall);
    expect(getSendFailure(new Error("Insufficient funds for gas * price + value"))).toEqual(shortfall);
    expect(getSendFailure(new Error("Not enough balance for alice.near (balance: 1, cost: 2)"))).toEqual(shortfall);
  });

  test("keeps the not sent wording for errors raised before anything is broadcast", () => {
    expect(getSendFailure(new SwapKitError("core_transaction_user_rejected"))).toEqual(generic);
    expect(getSendFailure({ code: 4001 })).toEqual(generic);
    expect(getSendFailure(new SwapKitError("wallet_missing_params", { param: "messages" }))).toEqual(generic);
    expect(getSendFailure(new SwapKitError("wallet_chain_not_supported", { chain: Chain.Ton }))).toEqual(generic);
    expect(getSendFailure(new SwapKitError("wallet_okx_chain_not_supported", { chain: Chain.Ton }))).toEqual(generic);
    expect(getSendFailure(new SwapKitError("wallet_ledger_webhid_not_supported"))).toEqual(generic);
    expect(getSendFailure(new SwapKitError("core_wallet_connection_not_found"))).toEqual(generic);
    expect(getSendFailure(new SwapKitError("core_transaction_invalid_recipient_address"))).toEqual(generic);
    expect(getSendFailure(new SwapKitError("toolbox_utxo_invalid_address", { address: "x" }))).toEqual(generic);
  });

  test("explains a memo the Stellar toolbox rejected", () => {
    expect(
      getSendFailure(new SwapKitError("helpers_invalid_memo_type", { chain: Chain.Stellar, memoType: "id" })),
    ).toEqual(notSent("The memo isn’t valid for the memo type you chose. Check both and try again."));
  });

  test("explains a destination tag the XRP toolbox rejected", () => {
    expect(
      getSendFailure(new SwapKitError("toolbox_ripple_invalid_destination_tag", { destinationTag: 1, xAddressTag: 2 })),
    ).toEqual(
      notSent(
        "The destination tag isn’t valid. Use a number from 0 to 4294967295, or the tag already included in the address.",
      ),
    );
  });

  test.each([
    [
      new SwapKitError({
        errorKey: "toolbox_utxo_output_below_dust",
        info: { chain: Chain.Dogecoin, dustThreshold: 100000, value: 1 },
      }),
      "The amount is below the minimum this network accepts (0.001 DOGE). Send a larger amount.",
    ],
    [
      new SwapKitError("toolbox_utxo_output_below_dust"),
      "The amount is below the minimum this network accepts. Send a larger amount.",
    ],
    [
      new SwapKitError("toolbox_utxo_amount_above_safe_integer"),
      "The amount is too large to send in one payment. Try a smaller amount.",
    ],
    [
      new SwapKitError("toolbox_stellar_recipient_no_trustline"),
      "The recipient can’t receive this token yet. Their Stellar account must exist and have a trustline for it.",
    ],
    [
      new SwapKitError("toolbox_stellar_recipient_trustline_not_authorized"),
      "The token issuer hasn’t authorized the recipient to hold this token yet.",
    ],
    [
      new SwapKitError({ errorKey: "toolbox_stellar_recipient_trustline_full", info: { available: "12.5" } }),
      "The recipient can’t receive this much of this token. They can receive up to 12.5 more.",
    ],
    [
      new SwapKitError("toolbox_stellar_recipient_trustline_full"),
      "The recipient can’t receive this much of this token. Try a smaller amount.",
    ],
  ])("explains a transfer the toolbox refused before signing: %s", (error, text) => {
    expect(getSendFailure(error)).toEqual(notSent(text));
  });

  test("does not claim the payment was not sent when the wallet may have broadcast it", () => {
    expect(
      getSendFailure(new SwapKitError("wallet_walletconnect_method_not_supported", { method: "near_tx_hash" })),
    ).toEqual(unconfirmed);
    expect(getSendFailure(new SwapKitError("toolbox_hypercore_transfer_hash_not_found"))).toEqual(unconfirmed);
  });

  test("trusts an unconfirmed Tron payment over what the node said about the balance", () => {
    const error = Object.assign(new Error("Account resource insufficient error."), {
      errorKey: "toolbox_tron_broadcast_unconfirmed",
    });
    expect(getSendFailure(error)).toEqual(unconfirmed);
  });

  test("treats RPC failures and timeouts as unconfirmed", () => {
    expect(getSendFailure(new Error("request timed out"))).toEqual(unconfirmed);
    expect(getSendFailure(Object.assign(new Error("rpc down"), { errorKey: "core_transaction_failed" }))).toEqual(
      unconfirmed,
    );
    expect(getSendFailure({ code: -32603, message: "Internal JSON-RPC error." })).toEqual(unconfirmed);
  });

  test("treats unknown errors as unconfirmed", () => {
    expect(getSendFailure(new Error("boom"))).toEqual(unconfirmed);
    expect(getSendFailure("boom")).toEqual(unconfirmed);
    expect(getSendFailure(null)).toEqual(unconfirmed);
  });
});

describe("getSendErrorDetail", () => {
  test("keeps the wallet's reason when it is passed as the second argument", () => {
    const error = new SwapKitError("wallet_keepkey_method_not_supported", { reason: "no Cosmos tokens" });
    expect(getSendFailure(error).header).toBe("Not confirmed");
    expect(getSendErrorDetail(error)).toBe('wallet_keepkey_method_not_supported: {"reason":"no Cosmos tokens"}');
  });

  test("keeps the error key when the context carries its own message", () => {
    const error = new SwapKitError("wallet_okx_chain_not_supported", { chain: Chain.Ton, message: "Mainnet only" });
    expect(getSendErrorDetail(error)).toBe(
      `wallet_okx_chain_not_supported: {"chain":"${Chain.Ton}","message":"Mainnet only"}`,
    );
  });

  test("keeps the error key next to a wrapped error's message", () => {
    expect(getSendErrorDetail(new SwapKitError("wallet_okx_chain_not_supported", new Error("boom")))).toBe(
      "wallet_okx_chain_not_supported: boom",
    );
  });

  test("leaves info errors and plain errors as they are", () => {
    const error = new SwapKitError({
      errorKey: "wallet_keepkey_method_not_supported",
      info: { reason: "no XRP tokens" },
    });
    expect(getSendErrorDetail(error)).toBe(error.message);
    expect(getSendErrorDetail(new Error("rpc down"))).toBe("rpc down");
  });
});

describe("reportSendError", () => {
  const context = { chain: Chain.Ethereum, walletType: WalletOption.KEYSTORE };
  const secretMessage = "transfer of 1.5 ETH to 0x000000000000000000000000000000000000dEaD failed";
  let capture: ReturnType<typeof spyOn>;
  let breadcrumb: ReturnType<typeof spyOn>;

  beforeEach(() => {
    capture = spyOn(sentry, "captureWidgetError").mockImplementation(() => {});
    breadcrumb = spyOn(sentry, "addSentryBreadcrumb").mockImplementation(() => {});
  });

  afterEach(() => {
    capture.mockRestore();
    breadcrumb.mockRestore();
  });

  test("captures only chain, wallet type, step and error key", () => {
    const error = Object.assign(new Error(secretMessage), { errorKey: "core_transaction_failed" });

    expect(reportSendError(error, context)).toBe("failed");
    expect(capture).toHaveBeenCalledTimes(1);

    const [captured, meta] = capture.mock.calls[0] as [Error, { category: string; tags: Record<string, string> }];
    expect(captured).not.toBe(error);
    expect(captured.message).toBe("Send failed: core_transaction_failed");
    expect(meta).toEqual({
      category: "transaction",
      tags: {
        chain: Chain.Ethereum,
        errorKey: "core_transaction_failed",
        stage: "send_sign",
        walletType: WalletOption.KEYSTORE,
      },
    });
    expect(JSON.stringify(capture.mock.calls)).not.toContain("dEaD");
    expect(JSON.stringify(breadcrumb.mock.calls)).not.toContain("dEaD");
  });

  test("uses unknown when the error has no key or the wallet type is unknown", () => {
    reportSendError(new Error(secretMessage), { chain: Chain.Ethereum, walletType: null });

    const [captured, meta] = capture.mock.calls[0] as [Error, { tags: Record<string, string> }];
    expect(captured.message).toBe("Send failed: unknown");
    expect(meta.tags.walletType).toBe("unknown");
  });

  test("records a rejection as a breadcrumb, not an error", () => {
    expect(reportSendError({ code: 4001 }, context)).toBe("cancelled");
    expect(capture).not.toHaveBeenCalled();
    expect(breadcrumb).toHaveBeenCalledWith("Send stage: cancelled", "transaction", {
      chain: Chain.Ethereum,
      step: "cancelled",
      walletType: WalletOption.KEYSTORE,
    });
  });
});
