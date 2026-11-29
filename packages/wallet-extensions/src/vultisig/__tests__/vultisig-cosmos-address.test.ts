// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";

import { vultisigWallet } from "../index";

const ADDRESS = "cosmos1sender";

afterEach(() => {
  globalThis.window = undefined;
});

describe("Vultisig Cosmos address", () => {
  test.each([
    { case: "an authorised site", responses: { get_accounts: [ADDRESS] } },
    { case: "a first connection", responses: { get_accounts: [], request_accounts: [ADDRESS] } },
    // Extension builds before August 2025 answered with the bare address, and with nothing when not authorised.
    { case: "a first connection to an older extension", responses: { request_accounts: ADDRESS } },
  ])("connects GAIA with the account address for $case", async ({ responses }) => {
    const request = async ({ method }) => (method === "wallet_switch_chain" ? null : responses[method]);
    globalThis.window = { vultisig: { cosmos: { request } } };

    const added = [];
    await vultisigWallet.connectVultisig.connectWallet({ addChain: (wallet) => added.push(wallet) })([Chain.Cosmos]);

    expect(added).toHaveLength(1);
    expect(added[0].address).toBe(ADDRESS);
  });
});
