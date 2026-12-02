import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import type { KeepKeySdk } from "@keepkey/keepkey-sdk";
import { AssetValue, Chain, GAIAConfig } from "@swapkit/helpers";

import { cosmosWalletMethods } from "../src/keepkey/chains/cosmos";
import { cosmosNodeMock, keepKeyAddress } from "./helpers/cosmosNode";

const recipient = "cosmos1recipient";

const nodeRequests: string[] = [];

const deviceRefusal = new Error("refused on device");
const signCalls: unknown[] = [];

const sdk = {
  address: { cosmosGetAddress: () => Promise.resolve({ address: keepKeyAddress }) },
  cosmos: {
    cosmosSignAmino: mock((request: unknown) => {
      signCalls.push(request);
      return Promise.reject(deviceRefusal);
    }),
  },
} as unknown as KeepKeySdk;

describe("KeepKey Cosmos transfer", () => {
  let fetchSpy: { mockRestore: () => void } | undefined;

  beforeEach(() => {
    signCalls.length = 0;
    nodeRequests.length = 0;
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
      cosmosNodeMock((method) => nodeRequests.push(method)) as typeof fetch,
    );
  });

  afterEach(() => {
    fetchSpy?.mockRestore();
  });

  it("asks the device to sign the ATOM amount, recipient and memo it was given", async () => {
    const wallet = await cosmosWalletMethods({ sdk });

    const transfer = wallet.transfer({
      assetValue: AssetValue.from({ chain: Chain.Cosmos, value: "0.1" }),
      memo: "keepkey transfer",
      recipient,
    });

    await expect(transfer).rejects.toBe(deviceRefusal);
    expect(signCalls).toEqual([
      {
        signDoc: expect.objectContaining({
          account_number: "17",
          chain_id: GAIAConfig.chainId,
          memo: "keepkey transfer",
          msgs: [
            {
              type: "cosmos-sdk/MsgSend",
              value: {
                amount: [{ amount: "100000", denom: "uatom" }],
                from_address: keepKeyAddress,
                to_address: recipient,
              },
            },
          ],
          sequence: "4",
        }),
        signerAddress: keepKeyAddress,
      },
    ]);
  });

  it("rejects a non-ATOM asset before reaching the node or the device", async () => {
    const wallet = await cosmosWalletMethods({ sdk });
    nodeRequests.length = 0;

    const transfer = wallet.transfer({
      assetValue: AssetValue.from({ asset: "GAIA.KUJI", value: "0.1" }),
      memo: "keepkey transfer",
      recipient,
    });

    await expect(transfer).rejects.toThrow("wallet_keepkey_method_not_supported");
    expect(signCalls).toHaveLength(0);
    expect(nodeRequests).toHaveLength(0);
  });
});
