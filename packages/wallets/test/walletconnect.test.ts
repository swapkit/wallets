import { beforeEach, describe, expect, it, mock } from "bun:test";
import { base64, hex } from "@scure/base";
import { Chain, SKConfig, SwapKitError } from "@swapkit/helpers";

import {
  decodePublicKey,
  getNearTransactionHash,
  getWalletConnectCosmosAccounts,
  getWalletConnectSignature,
  walletconnectWallet,
} from "../src/walletconnect";

const connectCalls: Record<string, unknown>[] = [];
const openedUris: string[] = [];
let signClientInits = 0;
let approvedNamespaces: Record<string, { accounts: string[]; events: string[]; methods: string[] }> | undefined;
let disconnectCalls = 0;

mock.module("@walletconnect/sign-client", () => ({
  SignClient: {
    init: ({ metadata }: { metadata: unknown }) => {
      signClientInits += 1;
      const client = {
        connect: (params: Record<string, unknown>) => {
          connectCalls.push({ ...params, metadata: client.metadata });
          const approval = () =>
            approvedNamespaces
              ? Promise.resolve({
                  expiry: Math.floor(Date.now() / 1000) + 60,
                  namespaces: approvedNamespaces,
                  peer: { metadata: { name: "Test Wallet" } },
                  topic: "t",
                })
              : Promise.reject(new Error("Proposal expired"));
          return Promise.resolve({ approval, uri: "wc:fresh" });
        },
        disconnect: () => {
          disconnectCalls += 1;
          return Promise.resolve();
        },
        metadata,
        off: () => {},
        on: () => {},
        session: { getAll: () => [] },
      };
      return Promise.resolve(client);
    },
  },
}));

mock.module("@walletconnect/modal", () => ({
  WalletConnectModal: class {
    closeModal() {}
    openModal({ uri }: { uri: string }) {
      openedUris.push(uri);
    }
  },
}));

const compressedPublicKey = Uint8Array.from([2, ...Array.from({ length: 32 }, (_, index) => index + 1)]);

describe("WalletConnect direct signing support", () => {
  it("marks non-EVM chains with WalletConnect signers as direct signing capable", () => {
    const { signingSupport } = walletconnectWallet.connectWalletconnect;

    expect(signingSupport[Chain.Cosmos]?.direct).toBe(true);
    expect(signingSupport[Chain.Kujira]?.direct).toBe(true);
    expect(signingSupport[Chain.Maya]?.direct).toBe(true);
    expect(signingSupport[Chain.Near]?.direct).toBe(true);
    expect(signingSupport[Chain.THORChain]?.direct).toBe(true);
    expect(signingSupport[Chain.Tron]?.direct).toBe(true);
  });
});

describe("WalletConnect connect", () => {
  const connect = (options?: { metadata: { description: string; icons: string[]; name: string; url: string } }) =>
    walletconnectWallet.connectWalletconnect.connectWallet({ addChain: () => {} })([Chain.Ethereum], options);

  beforeEach(() => {
    connectCalls.length = 0;
    openedUris.length = 0;
    signClientInits = 0;
    approvedNamespaces = undefined;
    disconnectCalls = 0;
  });

  it("proposes over a fresh pairing and shows its QR code", async () => {
    SKConfig.set({ apiKeys: { walletConnectProjectId: "fresh-pairing-project" } });

    await expect(connect()).rejects.toThrow(SwapKitError);

    expect(connectCalls).toHaveLength(1);
    expect(connectCalls[0]).not.toHaveProperty("pairingTopic");
    expect(openedUris).toEqual(["wc:fresh"]);
  });

  it("reuses one client per project and proposes with each call's metadata", async () => {
    SKConfig.set({ apiKeys: { walletConnectProjectId: "metadata-project" } });
    const appA = { description: "", icons: [], name: "App A", url: "https://a.example" };
    const appB = { description: "", icons: [], name: "App B", url: "https://b.example" };

    await expect(connect({ metadata: appA })).rejects.toThrow(SwapKitError);
    await expect(connect({ metadata: appB })).rejects.toThrow(SwapKitError);

    expect(signClientInits).toBe(1);
    expect(connectCalls.map(({ metadata }) => metadata)).toEqual([appA, appB]);
  });

  it("connects only the requested chains the wallet approved", async () => {
    SKConfig.set({ apiKeys: { walletConnectProjectId: "partial-approval-project" } });
    approvedNamespaces = {
      cosmos: {
        accounts: ["cosmos:thorchain:thor1approved"],
        events: [],
        methods: ["cosmos_signAmino", "cosmos_getAccounts"],
      },
      eip155: {
        accounts: ["eip155:1:0x1111111111111111111111111111111111111111"],
        events: [],
        methods: ["eth_sendTransaction"],
      },
    };
    const added: { address: string; chain: Chain; walletAppName?: string }[] = [];

    await walletconnectWallet.connectWalletconnect.connectWallet({
      addChain: ({ address, chain, walletAppName }: (typeof added)[number]) =>
        added.push({ address, chain, walletAppName }),
    })([Chain.Ethereum, Chain.Avalanche, Chain.THORChain, Chain.Near]);

    expect(connectCalls[0]).not.toHaveProperty("requiredNamespaces");
    expect(added.sort((a, b) => a.chain.localeCompare(b.chain))).toEqual([
      { address: "0x1111111111111111111111111111111111111111", chain: Chain.Ethereum, walletAppName: "Test Wallet" },
      { address: "thor1approved", chain: Chain.THORChain, walletAppName: "Test Wallet" },
    ]);
  });

  it("fails and closes the session when the wallet approves none of the requested chains", async () => {
    SKConfig.set({ apiKeys: { walletConnectProjectId: "no-approved-chains-project" } });
    approvedNamespaces = { near: { accounts: ["near:mainnet:alice.near"], events: [], methods: [] } };

    const error = await connect().catch((error: unknown) => error);

    expect(error).toBeInstanceOf(SwapKitError);
    expect((error as SwapKitError).cause).toEqual({
      reason: "The wallet did not share an account for any of the requested chains",
    });
    expect(disconnectCalls).toBe(1);
  });
});

describe("decodePublicKey", () => {
  it("passes Uint8Array values through", () => {
    expect(decodePublicKey(compressedPublicKey)).toBe(compressedPublicKey);
  });

  it("decodes number arrays", () => {
    expect(decodePublicKey(Array.from(compressedPublicKey))).toEqual(compressedPublicKey);
  });

  it("decodes hex strings with and without a 0x prefix", () => {
    const encoded = hex.encode(compressedPublicKey);

    expect(decodePublicKey(encoded)).toEqual(compressedPublicKey);
    expect(decodePublicKey(`0x${encoded}`)).toEqual(compressedPublicKey);
  });

  it("decodes base64 strings", () => {
    expect(decodePublicKey(base64.encode(compressedPublicKey))).toEqual(compressedPublicKey);
  });

  it("decodes wrapped values", () => {
    expect(decodePublicKey({ value: base64.encode(compressedPublicKey) })).toEqual(compressedPublicKey);
  });

  it("returns undefined for undefined input", () => {
    expect(decodePublicKey(undefined)).toBeUndefined();
  });
});

describe("getWalletConnectCosmosAccounts", () => {
  const address = "cosmos1walletconnect";
  const fallbackAddress = "cosmos1fallback";
  const encodedPublicKey = base64.encode(compressedPublicKey);

  it("parses an array response with a base64 public key", () => {
    expect(getWalletConnectCosmosAccounts([{ address, pubkey: encodedPublicKey }], fallbackAddress)).toEqual([
      { address, algo: "secp256k1", pubkey: compressedPublicKey },
    ]);
  });

  it("parses an accounts wrapper response", () => {
    expect(
      getWalletConnectCosmosAccounts({ accounts: [{ address, publicKey: encodedPublicKey }] }, fallbackAddress),
    ).toEqual([{ address, algo: "secp256k1", pubkey: compressedPublicKey }]);
  });

  it("uses the fallback address when the account omits one", () => {
    expect(getWalletConnectCosmosAccounts([{ pubkey: encodedPublicKey }], fallbackAddress)).toEqual([
      { address: fallbackAddress, algo: "secp256k1", pubkey: compressedPublicKey },
    ]);
  });

  it("rejects accounts without a public key", () => {
    expect(() => getWalletConnectCosmosAccounts([{ address }], fallbackAddress)).toThrow(SwapKitError);
  });

  it("rejects accounts with an empty public key", () => {
    expect(() => getWalletConnectCosmosAccounts([{ address, pubkey: "" }], fallbackAddress)).toThrow(SwapKitError);
    expect(() => getWalletConnectCosmosAccounts([{ address, pubkey: [] }], fallbackAddress)).toThrow(SwapKitError);
  });
});

describe("getNearTransactionHash", () => {
  it("parses a plain string", () => {
    expect(getNearTransactionHash("plain-hash")).toBe("plain-hash");
  });

  it("parses an array-wrapped response", () => {
    expect(getNearTransactionHash(["array-hash"])).toBe("array-hash");
  });

  it("parses transaction outcome IDs", () => {
    expect(getNearTransactionHash({ transaction_outcome: { id: "outcome-hash" } })).toBe("outcome-hash");
  });

  it("parses transaction hashes", () => {
    expect(getNearTransactionHash({ transaction: { hash: "transaction-hash" } })).toBe("transaction-hash");
  });

  it("parses transactionHash values", () => {
    expect(getNearTransactionHash({ transactionHash: "camel-case-hash" })).toBe("camel-case-hash");
  });

  it("parses hash values", () => {
    expect(getNearTransactionHash({ hash: "hash" })).toBe("hash");
  });

  it("prefers the transaction outcome ID when several hashes are present", () => {
    expect(
      getNearTransactionHash({
        hash: "hash",
        transaction: { hash: "transaction-hash" },
        transaction_outcome: { id: "outcome-hash" },
        transactionHash: "camel-case-hash",
      }),
    ).toBe("outcome-hash");
  });

  it("returns an empty string for unparseable objects", () => {
    expect(getNearTransactionHash({ result: "unknown" })).toBe("");
  });
});

describe("getWalletConnectSignature", () => {
  it("passes valid signed responses through", () => {
    const response = {
      signature: {
        pub_key: { type: "tendermint/PubKeySecp256k1", value: base64.encode(compressedPublicKey) },
        signature: "signature",
      },
      signed: { chain_id: "cosmoshub-4" },
    };

    expect(getWalletConnectSignature(response)).toBe(response);
  });

  it("rejects invalid response shapes", () => {
    const invalidResponses: unknown[] = [null, "invalid", { signed: {} }];

    for (const response of invalidResponses) {
      expect(() => getWalletConnectSignature(response)).toThrow(SwapKitError);
    }
  });
});
