import { describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";

import {
  countInvalidUrls,
  endpointFieldFor,
  hasApiKeysRpcsChanges,
  isInactiveUntilReload,
  listCustomEndpoints,
} from "../custom-endpoints";

describe("custom endpoints", () => {
  test("Blockbook chains are saved as UTXO data providers and every other chain as an RPC", () => {
    expect(
      [Chain.Bitcoin, Chain.BitcoinCash, Chain.Litecoin, Chain.Dogecoin, Chain.Dash, Chain.Zcash].map(endpointFieldFor),
    ).toEqual([
      "utxoDataProviders",
      "utxoDataProviders",
      "utxoDataProviders",
      "utxoDataProviders",
      "utxoDataProviders",
      "utxoDataProviders",
    ]);
    expect([Chain.Ethereum, Chain.Cardano].map(endpointFieldFor)).toEqual(["rpcUrls", "rpcUrls"]);
  });

  test("an RPC already saved for a Blockbook chain stays listed instead of being dropped", () => {
    expect(
      listCustomEndpoints({
        rpcUrls: { [Chain.Bitcoin]: "https://btc-rpc.example" },
        utxoDataProviders: { [Chain.Litecoin]: "https://ltc.example" },
      }),
    ).toEqual([
      { chain: Chain.Litecoin, field: "utxoDataProviders", url: "https://ltc.example" },
      { chain: Chain.Bitcoin, field: "rpcUrls", url: "https://btc-rpc.example" },
    ]);
  });

  test("counts invalid URLs with each field's rules, ignoring empty rows", () => {
    expect(
      countInvalidUrls({
        blockchairApiUrl: "proxy.example",
        rpcUrls: { [Chain.Base]: "", [Chain.Ethereum]: "wss://eth.example" },
        utxoDataProviders: { [Chain.Bitcoin]: "wss://btc.example" },
      }),
    ).toBe(2);
  });

  test("an empty new row is an unsaved change, key order is not", () => {
    const applied = { rpcUrls: { [Chain.Base]: "https://b", [Chain.Ethereum]: "https://e" } };
    expect(
      hasApiKeysRpcsChanges(applied, { rpcUrls: { [Chain.Ethereum]: "https://e", [Chain.Base]: "https://b" } }),
    ).toBe(false);
    expect(hasApiKeysRpcsChanges(applied, { ...applied, utxoDataProviders: { [Chain.Bitcoin]: "" } })).toBe(true);
  });

  test("saved settings need a reload when the Studio loaded without Developer Mode", () => {
    const saved = { utxoDataProviders: { [Chain.Bitcoin]: "https://btc.example" } };
    expect(isInactiveUntilReload(false, saved)).toBe(true);
    expect(isInactiveUntilReload(true, saved)).toBe(false);
    expect(isInactiveUntilReload(false, { rpcUrls: { [Chain.Ethereum]: " " } })).toBe(false);
  });
});
