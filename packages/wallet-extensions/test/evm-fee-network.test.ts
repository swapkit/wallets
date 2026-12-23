// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { AssetValue, Chain, FeeOption, SKConfig } from "@swapkit/helpers";
import { getWeb3WalletMethods as getBitgetMethods } from "../src/bitget/helpers";
import { getWalletMethods as getOkxMethods } from "../src/okx/helpers";

const ADDRESS = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
const ZERO_HASH = `0x${"0".repeat(64)}`;
const GWEI = 10n ** 9n;

// A node whose gas price tells which network answered
const answer = (chainId: number, gasPrice: bigint) => (method: string) => {
  const hex = (value: bigint | number) => `0x${value.toString(16)}`;
  const answers = {
    eth_accounts: [ADDRESS],
    eth_blockNumber: hex(1),
    eth_chainId: hex(chainId),
    eth_estimateGas: hex(21_000),
    eth_gasPrice: hex(gasPrice),
    eth_getBlockByNumber: {
      baseFeePerGas: hex(gasPrice),
      difficulty: hex(0),
      extraData: "0x",
      gasLimit: hex(30_000_000),
      gasUsed: hex(0),
      hash: ZERO_HASH,
      miner: ADDRESS,
      nonce: "0x0000000000000000",
      number: hex(1),
      parentHash: ZERO_HASH,
      timestamp: hex(1),
      transactions: [],
    },
    eth_maxPriorityFeePerGas: hex(0),
    eth_requestAccounts: [ADDRESS],
  };
  return answers[method] ?? null;
};

const onEthereum = answer(1, 900n * GWEI);
const onBsc = answer(56, 1n * GWEI);
const walletOnEthereum = { request: async ({ method }) => onEthereum(method) };

const WALLETS = {
  Bitget: () => getBitgetMethods({ chain: Chain.BinanceSmartChain, walletProvider: walletOnEthereum }),
  OKX: () => {
    globalThis.window = { okxwallet: walletOnEthereum };
    return getOkxMethods(Chain.BinanceSmartChain);
  },
};

describe("EVM fees while the wallet is on another network", () => {
  const rpcUrls = SKConfig.get("rpcUrls")[Chain.BinanceSmartChain];
  let node: ReturnType<typeof Bun.serve>;

  beforeAll(() => {
    node = Bun.serve({
      fetch: async (request) => {
        const body = await request.json();
        const reply = ({ id, method }) => ({ id, jsonrpc: "2.0", result: onBsc(method) });
        return Response.json(Array.isArray(body) ? body.map(reply) : reply(body));
      },
      port: 0,
    });
    SKConfig.setRpcUrl(Chain.BinanceSmartChain, [node.url.href]);
  });
  afterEach(() => {
    globalThis.window = undefined;
  });
  afterAll(() => {
    SKConfig.setRpcUrl(Chain.BinanceSmartChain, rpcUrls);
    node.stop(true);
  });

  test.each(Object.entries(WALLETS))("%s reads the fee from the network of the transfer", async (_, connect) => {
    const { estimateTransactionFee } = await connect();
    const fee = await estimateTransactionFee({
      assetValue: AssetValue.from({ chain: Chain.BinanceSmartChain, value: 0.01 }),
      chain: Chain.BinanceSmartChain,
      feeOption: FeeOption.Average,
      from: ADDRESS,
      to: ADDRESS,
      value: 1n,
    });

    // 21,000 gas at 1 gwei with some margin, against 900 gwei on the wallet's network
    expect(fee.getValue("number")).toBeGreaterThan(0);
    expect(fee.getValue("number")).toBeLessThan(0.0001);
  });
});
