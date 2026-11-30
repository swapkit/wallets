import { afterAll, describe, expect, mock, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import * as realEvmToolbox from "@swapkit/toolboxes/evm";
import * as realEthers from "ethers";

const ADDRESS = "0x36Ef23294BF28Fa7Ebe05faCD7c755a86Cddb07E";

// Mirrors the Trust extension: a second eth_requestAccounts while one is pending fails with -32002.
class TrustLikeProvider {
  approved = false;
  pending = false;
  requestAccountsCalls = 0;

  async request({ method }: { method: string; params?: unknown[] }) {
    if (method === "eth_requestAccounts") {
      this.requestAccountsCalls += 1;
      if (this.approved) return [ADDRESS];
      if (this.pending) throw Object.assign(new Error("Request already pending"), { code: -32002 });
      this.pending = true;
      await new Promise((resolve) => setTimeout(resolve, 10));
      this.pending = false;
      this.approved = true;
      return [ADDRESS];
    }
    if (method === "eth_accounts") return this.approved ? [ADDRESS] : [];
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

mock.module("ethers", () => ({ ...realEthersSnapshot, BrowserProvider: MockBrowserProvider }));
mock.module("@swapkit/toolboxes/evm", () => ({
  getEvmToolboxAsync: async () => ({ getBalance: () => Promise.resolve([]), validateAddress: () => true }),
}));

afterAll(() => {
  mock.module("ethers", () => realEthersSnapshot);
  mock.module("@swapkit/toolboxes/evm", () => realEvmToolboxSnapshot);
});

describe("trust wallet extension", () => {
  test("connects several EVM chains on a site the wallet has not approved yet", async () => {
    const provider = new TrustLikeProvider();
    (globalThis as any).window = { trustwallet: provider };

    const { trustwalletWallet } = await import("../src/trustwallet");
    const added: { chain: Chain; address: string }[] = [];
    const connect = trustwalletWallet.connectTrustWallet.connectWallet({
      addChain: (wallet: { chain: Chain; address: string }) => added.push(wallet),
    } as any);

    await connect([Chain.Ethereum, Chain.Arbitrum, Chain.BinanceSmartChain, Chain.Base]);

    expect(provider.requestAccountsCalls).toBe(1);
    expect(added.map(({ chain }) => chain).sort()).toEqual(
      [Chain.Arbitrum, Chain.Base, Chain.BinanceSmartChain, Chain.Ethereum].sort(),
    );
    expect(added.every(({ address }) => address === ADDRESS)).toBe(true);
  });
});
