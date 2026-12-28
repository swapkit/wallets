import { describe, expect, mock, test } from "bun:test";
import { isUserRejectedRequest } from "@swapkit/helpers";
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

function setup(reply: () => Promise<unknown>, sessionProperties?: Record<string, string>) {
  const request = mock((_: { request: { params: unknown } }) => reply());
  const walletconnect = { client: { request }, session: { sessionProperties, topic: "t" } } as unknown as Walletconnect;
  return { request, signer: createTronSigner({ address, walletconnect }) };
}

describe("WalletConnect Tron signer", () => {
  test.each([
    ["flat when the wallet announces v1", { tron_method_version: "v1" }, transaction],
    ["nested otherwise", undefined, { transaction }],
  ])("sends the transaction %s", async (_, sessionProperties, expected) => {
    const { request, signer } = setup(() => Promise.resolve({ ...transaction, signature }), sessionProperties);

    await signer.signTransaction(transaction);

    expect(request.mock.calls[0]?.[0].request.params).toEqual({ address, transaction: expected });
  });

  test.each([
    ["plain", { signature, txID: "AA" }],
    ["inside result", { result: { ...transaction, signature } }],
    ["without an ID", { raw_data_hex: "0a02", signature }],
  ])("puts the signature of a reply %s on the requested transaction", async (_, reply) => {
    const { signer } = setup(() => Promise.resolve(reply));

    expect(await signer.signTransaction(transaction)).toEqual({ ...transaction, signature });
  });

  test.each([
    ["another ID", { ...transaction, signature, txID: "cc" }],
    ["other bytes and no ID", { raw_data_hex: "0a03", signature }],
    ["only a signature", { signature }],
    ["no signature", transaction],
    ["only a hash", "aa"],
    ["nothing", null],
  ])("refuses a reply with %s", async (_, reply) => {
    const { signer } = setup(() => Promise.resolve(reply));

    await expect(signer.signTransaction(transaction)).rejects.toThrow("wallet_walletconnect_invalid_method");
  });

  test("keeps the code of a rejection and says it in the message", async () => {
    const { signer } = setup(() => Promise.reject({ code: 5000, message: "Request declined" }));

    const error = await signer.signTransaction(transaction).catch((error: unknown) => error);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("User rejected the request: Request declined");
    expect(isUserRejectedRequest(error)).toBe(true);
  });

  test("says the wallet doesn't support the request when it answers with an unknown method", async () => {
    const { signer } = setup(() => Promise.reject({ code: 5201, message: "Unknown method(s) requested" }));

    await expect(signer.signTransaction(transaction)).rejects.toThrow("wallet_walletconnect_chain_not_supported");
  });
});
