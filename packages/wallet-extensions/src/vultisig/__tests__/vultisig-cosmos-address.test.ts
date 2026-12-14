// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";

import { vultisigWallet } from "../index";

const ADDRESS = "cosmos1sender";

afterEach(() => {
  globalThis.window = undefined;
});

function mockVultisigCosmos(responses: Record<string, unknown>) {
  const methods: string[] = [];
  const request = ({ method }) => {
    methods.push(method);
    return Promise.resolve(method === "wallet_switch_chain" ? null : responses[method]);
  };

  globalThis.window = { vultisig: { cosmos: { request } } };
  return methods;
}

function connectCosmos() {
  const added = [];
  const connected = vultisigWallet.connectVultisig.connectWallet({ addChain: (wallet) => added.push(wallet) })([
    Chain.Cosmos,
  ]);
  return { added, connected };
}

describe("Vultisig Cosmos address", () => {
  test.each([
    { authorises: false, case: "an authorised site", responses: { get_accounts: [ADDRESS] } },
    { authorises: true, case: "a first connection", responses: { get_accounts: [], request_accounts: [ADDRESS] } },
    // Extension builds before August 2025 answered with the bare address, and with nothing when not authorised.
    { authorises: true, case: "a first connection to an older extension", responses: { request_accounts: ADDRESS } },
  ])("connects GAIA with the account address for $case", async ({ authorises, responses }) => {
    const methods = mockVultisigCosmos(responses);

    const { added, connected } = connectCosmos();
    await connected;

    expect(added).toHaveLength(1);
    expect(added[0].address).toBe(ADDRESS);
    expect(methods.includes("request_accounts")).toBe(authorises);
  });

  test("refuses to connect when neither account reply carries an address", async () => {
    mockVultisigCosmos({ get_accounts: [], request_accounts: [] });

    const { added, connected } = connectCosmos();

    await expect(connected).rejects.toMatchObject({ errorKey: "wallet_provider_not_found" });
    expect(added).toEqual([]);
  });
});
