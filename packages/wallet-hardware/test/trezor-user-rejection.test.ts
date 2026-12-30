import { describe, expect, it, mock } from "bun:test";
import { Chain } from "@swapkit/helpers";

const answer = { error: { code: "", message: "" }, success: false };

mock.module("@trezor/connect-web", () => ({ default: { ethereumSignTransaction: () => Promise.resolve(answer) } }));

const { getEVMSigner } = await import("../src/trezor/evmSigner");

const FAILED = "wallet_trezor_failed_to_sign_transaction";
const payment = { gasLimit: 21000n, gasPrice: 1n, nonce: 1, to: "0xD32aaAEC45860b5330B8F7B101ED8d5D01E99f38" };

describe("a Trezor that doesn't sign", () => {
  // Only what the device itself refused is certain not to be signed
  it.each([
    ["Failure_ActionCancelled", "core_transaction_user_rejected"],
    ["Failure_PinCancelled", "core_transaction_user_rejected"],
    ["Method_Interrupted", FAILED],
    ["Method_Cancel", FAILED],
    ["Device_Disconnected", FAILED],
  ])("turns %s into %s", async (code, errorKey) => {
    answer.error = { code, message: "Reason" };
    const signer = await getEVMSigner({
      chain: Chain.Ethereum,
      derivationPath: [44, 60, 0, 0, 0],
      provider: {} as never,
    });

    await expect(signer.signTransaction(payment)).rejects.toMatchObject({ errorKey, info: { code, error: "Reason" } });
  });
});
