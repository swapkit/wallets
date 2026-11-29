// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import { vultisigWallet } from "../index";

const XRP_ADDRESS = "rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh";
const RLUSD = "XRP.RLUSD-rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De";

afterEach(() => {
  globalThis.window = undefined;
});

function mockVultisig(providerKey: string, address: string) {
  const requests: { method: string; params: unknown[] }[] = [];

  const request = ({ method, params }, callback) => {
    if (method === "send_transaction") {
      requests.push({ method, params });
      callback(null, "tx-hash");
      return Promise.resolve("tx-hash");
    }

    return Promise.resolve(method === "wallet_switch_chain" ? null : [address]);
  };

  globalThis.window = { vultisig: { [providerKey]: { request } } };
  return requests;
}

async function connectVultisig(chain: Chain) {
  const added = [];
  await vultisigWallet.connectVultisig.connectWallet({ addChain: (wallet) => added.push(wallet) })([chain]);
  return added[0];
}

describe("Vultisig transfers on chains that only send the native coin", () => {
  test.each([
    { address: XRP_ADDRESS, asset: RLUSD, chain: Chain.Ripple, providerKey: "ripple" },
    { address: "kujira1sender", asset: "KUJI.USK", chain: Chain.Kujira, providerKey: "cosmos" },
  ])("refuses $asset instead of sending the native coin", async ({ address, asset, chain, providerKey }) => {
    const requests = mockVultisig(providerKey, address);
    const wallet = await connectVultisig(chain);

    const transfer = wallet.transfer({
      assetValue: AssetValue.from({ asset, asyncTokenLookup: false, value: "1000" }),
      from: address,
      recipient: `${address}-recipient`,
    });

    await expect(transfer).rejects.toMatchObject({ errorKey: "wallet_vultisig_token_transfer_not_supported" });
    expect(requests).toEqual([]);
  });

  test("still sends native XRP", async () => {
    const requests = mockVultisig("ripple", XRP_ADDRESS);
    const wallet = await connectVultisig(Chain.Ripple);

    await wallet.transfer({
      assetValue: AssetValue.from({ chain: Chain.Ripple, value: "1" }),
      from: XRP_ADDRESS,
      recipient: "rPEPPER7kfTD9w2To4CQk6UCfuHM9c6GDY",
    });

    expect(requests).toEqual([
      {
        method: "send_transaction",
        params: [{ data: "", from: XRP_ADDRESS, to: "rPEPPER7kfTD9w2To4CQk6UCfuHM9c6GDY", value: "1000000" }],
      },
    ]);
  });
});
