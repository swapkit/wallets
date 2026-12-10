import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import { actions, createTransaction, KeyPair, type Transaction } from "near-api-js";

const realNearConnect = { ...(await import("@hot-labs/near-connect")) };
const { nearActionsToConnectorActions } = realNearConnect;

const keyPair = KeyPair.fromRandom("ed25519");
const sentTransactions: unknown[] = [];
let rememberedWallet = true;
let connectError: Error | undefined;

// Stands in for a NEAR Connect wallet. Like NEAR Connect's own wallet wrappers, it turns the actions it
// receives into connector actions with the library's converter before they leave the page.
const nearConnectWallet = {
  getAccounts: () => Promise.resolve([{ accountId: "alice.near" }]),
  signAndSendTransaction: (params: { actions: Parameters<typeof nearActionsToConnectorActions>[0] }) => {
    sentTransactions.push({ ...params, actions: nearActionsToConnectorActions(params.actions) });
    return Promise.resolve({ transaction: { hash: "near-connect-hash" } });
  },
  signOut: () => Promise.resolve(),
};

mock.module("@hot-labs/near-connect", () => ({
  ...realNearConnect,
  NearConnector: class {
    wallet() {
      return rememberedWallet ? Promise.resolve(nearConnectWallet) : Promise.reject(new Error("No accounts found"));
    }

    connect() {
      return connectError ? Promise.reject(connectError) : Promise.resolve(nearConnectWallet);
    }
  },
}));

afterAll(() => {
  mock.module("@hot-labs/near-connect", () => realNearConnect);
});

async function connectNearWallet() {
  const { walletSelectorWallet } = await import("../src/near-wallet-selector");
  const added: Record<string, unknown>[] = [];

  await walletSelectorWallet.connectWalletSelector.connectWallet({
    addChain: (chainWallet) => added.push(chainWallet as Record<string, unknown>),
  })([Chain.Near]);

  return added[0] as { address: string; signAndBroadcastTransaction: (transaction: Transaction) => Promise<string> };
}

describe("NEAR Connect signer", () => {
  beforeEach(() => {
    sentTransactions.length = 0;
    rememberedWallet = true;
    connectError = undefined;
  });

  test("sends a toolbox transaction as actions NEAR Connect converts for the wallet", async () => {
    const wallet = await connectNearWallet();
    const transaction = createTransaction(
      "alice.near",
      keyPair.getPublicKey(),
      "wrap.near",
      8n,
      [
        actions.functionCall("ft_transfer", { amount: "5", receiver_id: "bob.near" }, 30_000_000_000_000n, 1n),
        actions.transfer(10n ** 24n),
        actions.addFullAccessKey(keyPair.getPublicKey()),
      ],
      new Uint8Array(32).fill(4),
    );

    expect(wallet.address).toBe("alice.near");
    expect(await wallet.signAndBroadcastTransaction(transaction)).toBe("near-connect-hash");
    expect(sentTransactions).toEqual([
      {
        actions: [
          {
            params: {
              args: { amount: "5", receiver_id: "bob.near" },
              deposit: "1",
              gas: "30000000000000",
              methodName: "ft_transfer",
            },
            type: "FunctionCall",
          },
          { params: { deposit: "1000000000000000000000000" }, type: "Transfer" },
          {
            params: { accessKey: { nonce: 0, permission: "FullAccess" }, publicKey: keyPair.getPublicKey().toString() },
            type: "AddKey",
          },
        ],
        network: "mainnet",
        receiverId: "wrap.near",
        signerId: "alice.near",
      },
    ]);
  });

  test("reports a closed NEAR Connect wallet list as a rejected connection", async () => {
    rememberedWallet = false;
    connectError = new Error("User rejected");

    await expect(connectNearWallet()).rejects.toMatchObject({
      cause: { message: "User rejected" },
      errorKey: "wallet_connection_rejected_by_user",
    });
  });
});
