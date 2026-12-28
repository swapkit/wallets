import { describe, expect, mock, test } from "bun:test";
import type { TronTransaction } from "@swapkit/toolboxes/tron";
import type { Walletconnect } from "../src/walletconnect";
import { createTronSigner } from "../src/walletconnect/tronSigner";

const address = "TLyqzVGLV1srkB7dToTAEqgDSfPtXRJZYH";
const transaction = {
  raw_data: { contract: [] },
  raw_data_hex: "0a02",
  txID: "aa",
  visible: true,
} as unknown as TronTransaction;
const signature = ["bb"];

function setup(reply: unknown, sessionProperties?: Record<string, string>) {
  const request = mock((_: { request: { params: unknown } }) => Promise.resolve(reply));
  const walletconnect = { client: { request }, session: { sessionProperties, topic: "t" } } as unknown as Walletconnect;
  return { request, signer: createTronSigner({ address, walletconnect }) };
}

describe("WalletConnect Tron signer", () => {
  test.each([
    ["flat when the wallet announces v1", { tron_method_version: "v1" }, transaction],
    ["nested otherwise", undefined, { transaction }],
  ])("sends the transaction %s", async (_, sessionProperties, expected) => {
    const { request, signer } = setup({ ...transaction, signature }, sessionProperties);

    await signer.signTransaction(transaction);

    expect(request.mock.calls[0]?.[0].request.params).toEqual({ address, transaction: expected });
  });

  test.each([
    ["plain", { signature, txID: "aa" }],
    ["inside result", { result: { ...transaction, signature } }],
  ])("puts the signature of a reply %s on the requested transaction", async (_, reply) => {
    const { signer } = setup(reply);

    expect(await signer.signTransaction(transaction)).toEqual({ ...transaction, signature });
  });

  test.each([
    ["another ID", { ...transaction, signature, txID: "cc" }],
    ["no signature", transaction],
    ["nothing", null],
  ])("refuses a reply with %s", async (_, reply) => {
    const { signer } = setup(reply);

    await expect(signer.signTransaction(transaction)).rejects.toThrow("wallet_walletconnect_invalid_method");
  });
});
