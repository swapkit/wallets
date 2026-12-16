import { describe, expect, it } from "bun:test";
import { Chain } from "@swapkit/helpers";

import { chainToChainId, getApprovedChains } from "../src/walletconnect/helpers";

describe("getApprovedChains", () => {
  it("keeps only the chains the wallet shared an account for", () => {
    const accounts = [
      `${chainToChainId(Chain.Ethereum)}:0x1111111111111111111111111111111111111111`,
      `${chainToChainId(Chain.Base)}:0x1111111111111111111111111111111111111111`,
    ];

    const chains = [Chain.Ethereum, Chain.Base, Chain.Avalanche, Chain.THORChain, Chain.Near, Chain.XLayer];

    expect(getApprovedChains(chains, accounts)).toEqual([Chain.Ethereum, Chain.Base]);
  });
});
