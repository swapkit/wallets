import { afterAll, describe, expect, mock, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import * as realEvmToolbox from "@swapkit/toolboxes/evm";
import * as realSolanaToolbox from "@swapkit/toolboxes/solana";
import * as realTronToolbox from "@swapkit/toolboxes/tron";
import * as realUtxoToolbox from "@swapkit/toolboxes/utxo";
import * as realEthers from "ethers";

const ADDRESS = "0x36Ef23294BF28Fa7Ebe05faCD7c755a86Cddb07E";
const BTC_ADDRESS = "bc1q4kvfk9e3de84gyucqfxn3x0u56pzfpne8l4grs";
const SOL_ADDRESS = "HK1SFzP5AXMH2dyu8pxXkawoMLt6Ky9GuZejX9fZq2Mv";
const TRON_ADDRESS = "TKqcarwynR6HvuLazy6ZUkbNzdQShzgkJo";

// One approval window at a time, across every chain, like the extension.
const approvals = { open: 0, rejected: 0 };
async function approve<T>(value: T) {
  if (approvals.open > 0) {
    approvals.rejected += 1;
    throw Object.assign(new Error("Request already pending"), { code: -32002 });
  }
  approvals.open += 1;
  await new Promise((resolve) => setTimeout(resolve, 10));
  approvals.open -= 1;
  return value;
}

// Mirrors the Trust extension: a second eth_requestAccounts while one is pending fails with -32002.
class TrustLikeProvider {
  approved = false;
  requestAccountsCalls = 0;
  revokeCalls = 0;

  async request({ method }: { method: string; params?: unknown[] }) {
    if (method === "eth_requestAccounts") {
      this.requestAccountsCalls += 1;
      if (this.approved) return [ADDRESS];
      await approve(null);
      this.approved = true;
      return [ADDRESS];
    }
    if (method === "eth_accounts") return this.approved ? [ADDRESS] : [];
    if (method === "wallet_revokePermissions") this.revokeCalls += 1;
    return null;
  }
}

class MockBrowserProvider {
  constructor(readonly provider: TrustLikeProvider) {}

  send(method: string, params: unknown[]) {
    return this.provider.request({ method, params });
  }

  async getSigner() {
    const [address] = (await this.provider.request({ method: "eth_accounts" })) as string[];
    if (!address) throw new Error("no account");
    return { getAddress: () => Promise.resolve(address) };
  }
}

const realEthersSnapshot = { ...realEthers };
const realEvmToolboxSnapshot = { ...realEvmToolbox };
const realSolanaToolboxSnapshot = { ...realSolanaToolbox };
const realTronToolboxSnapshot = { ...realTronToolbox };
const realUtxoToolboxSnapshot = { ...realUtxoToolbox };

mock.module("ethers", () => ({ ...realEthersSnapshot, BrowserProvider: MockBrowserProvider }));
mock.module("@swapkit/toolboxes/evm", () => ({
  getEvmToolboxAsync: async () => ({ getBalance: () => Promise.resolve([]), validateAddress: () => true }),
}));
mock.module("@swapkit/toolboxes/solana", () => ({ ...realSolanaToolboxSnapshot, getSolanaToolbox: () => ({}) }));
mock.module("@swapkit/toolboxes/tron", () => ({ ...realTronToolboxSnapshot, getTronToolbox: () => ({}) }));
mock.module("@swapkit/toolboxes/utxo", () => ({
  ...realUtxoToolboxSnapshot,
  getScriptTypeForAddress: () => "P2WPKH",
  getUtxoToolbox: () => ({}),
}));

afterAll(() => {
  mock.module("ethers", () => realEthersSnapshot);
  mock.module("@swapkit/toolboxes/evm", () => realEvmToolboxSnapshot);
  mock.module("@swapkit/toolboxes/solana", () => realSolanaToolboxSnapshot);
  mock.module("@swapkit/toolboxes/tron", () => realTronToolboxSnapshot);
  mock.module("@swapkit/toolboxes/utxo", () => realUtxoToolboxSnapshot);
});

function connectWith(provider: TrustLikeProvider & Record<string, unknown>) {
  (globalThis as any).window = { trustwallet: provider };
  const added: { chain: Chain; address: string; disconnect?: () => Promise<unknown> }[] = [];
  return {
    added,
    connect: async (chains: Chain[]) => {
      const { trustwalletWallet } = await import("../src/trustwallet");
      await trustwalletWallet.connectTrustWallet.connectWallet({
        addChain: (wallet: (typeof added)[number]) => added.push(wallet),
      } as any)(chains);
    },
  };
}

describe("trust wallet extension", () => {
  test("connects several EVM chains on a site the wallet has not approved yet", async () => {
    const provider = new TrustLikeProvider();
    const { added, connect } = connectWith(provider as never);

    await connect([Chain.Ethereum, Chain.Arbitrum, Chain.BinanceSmartChain, Chain.Base]);

    expect(provider.requestAccountsCalls).toBe(1);
    expect(added.map(({ chain }) => chain).sort()).toEqual(
      [Chain.Arbitrum, Chain.Base, Chain.BinanceSmartChain, Chain.Ethereum].sort(),
    );
    expect(added.every(({ address }) => address === ADDRESS)).toBe(true);

    await Promise.all(added.map(({ disconnect }) => disconnect?.()));
    expect(provider.revokeCalls).toBe(1);
  });

  test("asks for Bitcoin, Solana and Tron one approval at a time", async () => {
    approvals.rejected = 0;
    const provider = Object.assign(new TrustLikeProvider(), {
      bitcoin: { requestAccounts: () => approve([{ address: BTC_ADDRESS, purpose: "payment" }]) },
      solana: { connect: () => approve({ publicKey: { toString: () => SOL_ADDRESS } }), publicKey: null },
      tronLink: {
        request: () => approve({ code: 200 }),
        tronWeb: { defaultAddress: { base58: TRON_ADDRESS }, trx: { sign: () => Promise.resolve({}) } },
      },
    });
    const { added, connect } = connectWith(provider);

    await connect([Chain.Ethereum, Chain.Bitcoin, Chain.Solana, Chain.Tron, Chain.Base]);

    expect(approvals.rejected).toBe(0);
    expect(Object.fromEntries(added.map(({ chain, address }) => [chain, address]))).toEqual({
      [Chain.Base]: ADDRESS,
      [Chain.Bitcoin]: BTC_ADDRESS,
      [Chain.Ethereum]: ADDRESS,
      [Chain.Solana]: SOL_ADDRESS,
      [Chain.Tron]: TRON_ADDRESS,
    });
  });

  test("in the mobile app browser, connects the chains it injects and leaves out the rest", async () => {
    const holder = {
      ethereum: new TrustLikeProvider(),
      solana: { connect: () => approve({ publicKey: { toString: () => SOL_ADDRESS } }), publicKey: null },
      tron: {
        request: () => approve({ code: 200 }),
        tronWeb: { defaultAddress: { base58: TRON_ADDRESS }, trx: { sign: () => Promise.resolve({}) } },
      },
    };
    const { added, connect } = connectWith(holder as never);

    await connect([Chain.Ethereum, Chain.Bitcoin, Chain.Solana, Chain.Tron]);

    expect(Object.fromEntries(added.map(({ chain, address }) => [chain, address]))).toEqual({
      [Chain.Ethereum]: ADDRESS,
      [Chain.Solana]: SOL_ADDRESS,
      [Chain.Tron]: TRON_ADDRESS,
    });
  });

  test("a chain that fails to connect does not stop the other chains", async () => {
    const provider = Object.assign(new TrustLikeProvider(), {
      solana: { connect: () => Promise.reject(new Error("Solana unavailable")), publicKey: null },
      tronLink: {
        request: () => approve({ code: 200 }),
        tronWeb: { defaultAddress: { base58: TRON_ADDRESS }, trx: { sign: () => Promise.resolve({}) } },
      },
    });
    const { added, connect } = connectWith(provider);

    await connect([Chain.Ethereum, Chain.Solana, Chain.Tron]);

    expect(added.map(({ chain }) => chain).sort()).toEqual([Chain.Ethereum, Chain.Tron].sort());
  });

  test("fails when the only requested chain rejects without a reason", async () => {
    const provider = Object.assign(new TrustLikeProvider(), {
      solana: { connect: () => Promise.reject(undefined), publicKey: null },
    });
    const { added, connect } = connectWith(provider);

    await expect(connect([Chain.Solana])).rejects.toBeUndefined();
    expect(added).toEqual([]);
  });

  test("fails when none of the requested chains is injected, naming what the wallet does inject", async () => {
    const { added, connect } = connectWith({ ethereum: new TrustLikeProvider(), solana: {} } as never);

    await expect(connect([Chain.Bitcoin, Chain.Tron])).rejects.toMatchObject({
      errorKey: "wallet_provider_not_found",
      info: { chains: [Chain.Bitcoin, Chain.Tron], injected: ["ethereum", "solana"] },
    });
    expect(added).toEqual([]);
  });

  test("does not register Tron when the approval returns no success code", async () => {
    const provider = Object.assign(new TrustLikeProvider(), {
      tronLink: {
        request: () => Promise.resolve(undefined),
        tronWeb: { defaultAddress: { base58: TRON_ADDRESS }, trx: { sign: () => Promise.resolve({}) } },
      },
    });
    const { added, connect } = connectWith(provider);

    await expect(connect([Chain.Tron])).rejects.toMatchObject({
      message: expect.stringContaining("core_wallet_connection_failed"),
    });
    expect(added.some(({ chain }) => chain === Chain.Tron)).toBe(false);
  });
});
