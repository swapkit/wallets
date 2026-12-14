// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import { vultisigWallet } from "../index";

const XRP_ADDRESS = "rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh";
const RLUSD = "XRP.RLUSD-rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De";
const ATOM_IBC_USDC = "GAIA.USDC-ibc/F663521BF1836B00F5F177680F74BFB9A8B5654A694D0D2BC249E03CF2509013";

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
    { address: "cosmos1sender", asset: ATOM_IBC_USDC, chain: Chain.Cosmos, providerKey: "cosmos" },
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

  test.each([
    {
      address: XRP_ADDRESS,
      chain: Chain.Ripple,
      providerKey: "ripple",
      recipient: "rPEPPER7kfTD9w2To4CQk6UCfuHM9c6GDY",
    },
    { address: "cosmos1sender", chain: Chain.Cosmos, providerKey: "cosmos", recipient: "cosmos1recipient" },
    { address: "kujira1sender", chain: Chain.Kujira, providerKey: "cosmos", recipient: "kujira1recipient" },
  ])("still sends the native coin on $chain", async ({ address, chain, providerKey, recipient }) => {
    const requests = mockVultisig(providerKey, address);
    const wallet = await connectVultisig(chain);

    await wallet.transfer({ assetValue: AssetValue.from({ chain, value: "1" }), from: address, recipient });

    expect(requests).toEqual([
      { method: "send_transaction", params: [{ data: "", from: address, to: recipient, value: "1000000" }] },
    ]);
  });
});
