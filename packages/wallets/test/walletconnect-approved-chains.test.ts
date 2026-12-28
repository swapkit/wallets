import { describe, expect, it } from "bun:test";
import { Chain } from "@swapkit/helpers";

import { chainToChainId, getApprovedChainAccounts } from "../src/walletconnect/helpers";

describe("getApprovedChainAccounts", () => {
  it("keeps only the chains the wallet shared an account for", () => {
    const accounts = [
      `${chainToChainId(Chain.Ethereum)}:0x1111111111111111111111111111111111111111`,
      `${chainToChainId(Chain.Base)}:0x1111111111111111111111111111111111111111`,
    ];

    const chains = [Chain.Ethereum, Chain.Base, Chain.Avalanche, Chain.THORChain, Chain.Near, Chain.XLayer];

    expect(getApprovedChainAccounts(chains, accounts)).toEqual([
      { address: "0x1111111111111111111111111111111111111111", chain: Chain.Ethereum },
      { address: "0x1111111111111111111111111111111111111111", chain: Chain.Base },
    ]);
  });
});
