// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import { vultisigWallet } from "../index";

afterEach(() => {
  globalThis.window = undefined;
});

function mockVultisig(providerKey: string, address: string) {
  const requests: { method: string; params: unknown[] }[] = [];

  const request = ({ method, params }, callback) => {
    if (method === "send_transaction" || method === "deposit_transaction") {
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

describe("Vultisig transaction amounts", () => {
  // Each amount is 10000000000000001 base units, above Number.MAX_SAFE_INTEGER, where Number() rounds.
  test.each([
    {
      address: "maya1sender",
      chain: Chain.Maya,
      expected: { amount: { amount: "10000000000000001", decimals: 10 } },
      method: "send_transaction",
      providerKey: "mayachain",
      send: (wallet, params) => wallet.transfer(params),
      value: { asset: "MAYA.CACAO", value: "1000000.0000000001" },
    },
    {
      address: "thor1sender",
      chain: Chain.THORChain,
      expected: { amount: { amount: "10000000000000001", decimals: 8 } },
      method: "deposit_transaction",
      providerKey: "thorchain",
      send: (wallet, params) => wallet.deposit({ ...params, memo: "=:BTC.BTC:bc1recipient" }),
      value: { asset: "THOR.RUNE", value: "100000000.00000001" },
    },
    {
      address: "cosmos1sender",
      chain: Chain.Cosmos,
      expected: { value: "10000000000000001" },
      method: "send_transaction",
      providerKey: "cosmos",
      send: (wallet, params) => wallet.transfer(params),
      value: { asset: "GAIA.ATOM", value: "10000000000.000001" },
    },
  ])("$method on $chain asks Vultisig to sign the exact base amount", async ({
    address,
    chain,
    expected,
    method,
    providerKey,
    send,
    value,
  }) => {
    const requests = mockVultisig(providerKey, address);
    const wallet = await connectVultisig(chain);

    await send(wallet, { assetValue: AssetValue.from(value), from: address, recipient: `${address}-recipient` });

    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe(method);
    expect(requests[0].params[0]).toMatchObject(expected);
  });
});
