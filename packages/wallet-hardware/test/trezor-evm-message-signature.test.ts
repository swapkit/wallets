import { describe, expect, it, mock } from "bun:test";
import { Chain } from "@swapkit/helpers";
import { verifyMessage, Wallet } from "ethers";

const MESSAGE = "SwapKit";
const device = new Wallet(`0x${"11".repeat(32)}`);
const answer = { signature: "" };

mock.module("@trezor/connect-web", () => ({
  default: { ethereumSignMessage: () => Promise.resolve({ payload: { signature: answer.signature }, success: true }) },
}));

const { getEVMSigner } = await import("../src/trezor/evmSigner");

describe("trezor evm message signature", () => {
  it.each([
    ["without 0x", (signature: string) => signature.slice(2)],
    ["with 0x", (signature: string) => signature],
  ])("can be verified when the device answers %s", async (_, format) => {
    const expected = await device.signMessage(MESSAGE);
    answer.signature = format(expected);
    const signer = await getEVMSigner({
      chain: Chain.Ethereum,
      derivationPath: [44, 60, 0, 0, 0],
      provider: {} as never,
    });

    const signature = await signer.signMessage(MESSAGE);
    expect(signature).toBe(expected);
    expect(verifyMessage(MESSAGE, signature)).toBe(device.address);
  });
});
