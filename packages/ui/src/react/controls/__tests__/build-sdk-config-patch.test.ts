import { describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";

import { buildRuntimeSdkConfigPatch, buildSdkConfigPatch, buildSnippetSdkConfigPatch } from "../build-sdk-config-patch";

describe("Ledger Wallet credentials", () => {
  test("the snippet patch leaves empty credentials out", () => {
    expect(buildSdkConfigPatch({ integrations: { ledgerWalletProvider: { apiKey: "", dAppIdentifier: "" } } })).toEqual(
      {},
    );
  });

  test("the runtime patch clears credentials the user emptied", () => {
    const patch = buildRuntimeSdkConfigPatch({
      integrations: { ledgerWalletProvider: { apiKey: "", dAppIdentifier: "x" } },
    });

    expect(patch.integrations?.ledgerWalletProvider).toEqual({ apiKey: "", dAppIdentifier: "x" });
  });
});

describe("Blockchair and custom RPCs", () => {
  test("emit the Blockchair and Blockfrost keys, Blockchair host and valid RPCs in SKConfig's shape", () => {
    expect(
      buildSdkConfigPatch({
        apiKeys: { blockchair: " bc-key ", blockfrost: "bf-key" },
        blockchairApiUrl: "https://proxy.example",
        rpcUrls: { [Chain.Ethereum]: " https://eth.example ", [Chain.Base]: "wss://base.example" },
      }),
    ).toEqual({
      apiKeys: { blockchair: " bc-key ", blockfrost: "bf-key" },
      blockchairApiUrl: "https://proxy.example",
      rpcUrls: { [Chain.Base]: ["wss://base.example"], [Chain.Ethereum]: ["https://eth.example"] },
    });
  });

  test("leave out empty and invalid values", () => {
    expect(
      buildSdkConfigPatch({
        apiKeys: { blockchair: "", blockfrost: "" },
        blockchairApiUrl: "wss://proxy.example",
        rpcUrls: { [Chain.Ethereum]: "", [Chain.Base]: "base.example" },
        utxoDataProviders: { [Chain.Bitcoin]: "", [Chain.Litecoin]: "ltc.example" },
      }),
    ).toEqual({});
  });

  test("turn each Blockbook URL into a typed UTXO data provider entry", () => {
    expect(
      buildSdkConfigPatch({
        utxoDataProviders: { [Chain.Bitcoin]: " https://btc.example ", [Chain.Dogecoin]: "https://doge.example" },
      }),
    ).toEqual({
      utxoDataProviders: {
        [Chain.Bitcoin]: { type: "blockbook", url: "https://btc.example" },
        [Chain.Dogecoin]: { type: "blockbook", url: "https://doge.example" },
      },
    });
  });
});

describe("snippet config behind develop mode", () => {
  const form = {
    apiKeys: { blockchair: "bc-key", blockfrost: "bf-key", walletConnectProjectId: "wc" },
    blockchairApiUrl: "https://proxy.example",
    rpcUrls: { [Chain.Ethereum]: "https://eth.example" },
    utxoDataProviders: { [Chain.Bitcoin]: "https://btc.example" },
  };

  test("includes the Blockchair settings, RPCs and Blockbook providers in develop mode", () => {
    expect(buildSnippetSdkConfigPatch({ ...form, developMode: true })).toEqual({
      apiKeys: { blockchair: "bc-key", blockfrost: "bf-key", walletConnectProjectId: "wc" },
      blockchairApiUrl: "https://proxy.example",
      rpcUrls: { [Chain.Ethereum]: ["https://eth.example"] },
      utxoDataProviders: { [Chain.Bitcoin]: { type: "blockbook", url: "https://btc.example" } },
    });
  });

  test("leaves them out outside develop mode, keeping the other keys", () => {
    expect(buildSnippetSdkConfigPatch({ ...form, developMode: false })).toEqual({
      apiKeys: { walletConnectProjectId: "wc" },
    });
  });
});
