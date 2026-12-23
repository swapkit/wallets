// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { createHash, createPrivateKey, createPublicKey } from "node:crypto";
import { base58, base64, hex } from "@scure/base";
import { Account, Asset, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { Chain, SKConfig, UTXOScriptType } from "@swapkit/helpers";
import { getSolanaToolbox, verifySolanaSignedMessage } from "@swapkit/toolboxes/solana";
import { getTONToolbox, signTonData, verifyTonSignedData } from "@swapkit/toolboxes/ton";
import { getTronToolbox, verifyTronSignedMessage } from "@swapkit/toolboxes/tron";
import { getUtxoToolbox, verifyBitcoinSignedMessage } from "@swapkit/toolboxes/utxo";
import { actions, createTransaction, KeyPair } from "near-api-js";

import { getWalletMethods } from "../helpers";
import { onekeyWallet } from "../index";

const SUI_ADDRESS = `0x${"ab".repeat(32)}`;
const TRON_ADDRESS = "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8";

afterEach(() => {
  globalThis.window = undefined;
});

function tronTransaction(rawDataHex: string) {
  return {
    raw_data: { contract: [], expiration: 0, ref_block_bytes: "", ref_block_hash: "", timestamp: 0 },
    raw_data_hex: rawDataHex,
    txID: createHash("sha256").update(Buffer.from(rawDataHex, "hex")).digest("hex"),
  };
}

function stellarPayment(source: Keypair, amount: string) {
  return new TransactionBuilder(new Account(source.publicKey(), "1"), {
    fee: "100",
    networkPassphrase: Networks.PUBLIC,
  })
    .addOperation(Operation.payment({ amount, asset: Asset.native(), destination: Keypair.random().publicKey() }))
    .setTimeout(30)
    .build();
}

describe("OneKey Sui signer", () => {
  function mockSui(signTransaction) {
    globalThis.window = {
      $onekey: { sui: { getAccounts: async () => [{ address: SUI_ADDRESS, publicKey: "" }], signTransaction } },
    };
  }

  test("sends the exact transaction bytes and returns the wallet signature", async () => {
    const txBytes = new Uint8Array([1, 2, 3, 4]);
    let request: Record<string, any> | undefined;
    mockSui((input) => {
      request = input;
      return Promise.resolve({ bytes: input.transaction.serialize(), signature: "wallet-signature" });
    });

    const wallet = await getWalletMethods(Chain.Sui);
    const signed = await wallet.signTransaction(txBytes);

    expect(request.chain).toBe("sui:mainnet");
    expect(request.account.address).toBe(SUI_ADDRESS);
    expect(base64.decode(request.transaction.serialize())).toEqual(txBytes);
    expect(signed).toEqual({ bytes: base64.encode(txBytes), signature: "wallet-signature" });
  });

  test("rejects a signature over different bytes", async () => {
    mockSui(async () => ({ bytes: base64.encode(new Uint8Array([9, 9])), signature: "wallet-signature" }));

    const wallet = await getWalletMethods(Chain.Sui);

    await expect(wallet.signTransaction(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow("different transaction");
  });
});

describe("OneKey Tron signer", () => {
  function mockTron(sign, requestAccountsCode = 200) {
    globalThis.window = {
      $onekey: {
        tron: {
          request: ({ method, params }) => {
            if (method === "tron_signTransaction") return sign(params);
            if (method === "tron_accounts") return Promise.resolve([TRON_ADDRESS]);
            return Promise.resolve({ code: requestAccountsCode, message: "" });
          },
          // OneKey's own sign() is broken and its tronWeb can still have no address after an existing connection
          sign: () => Promise.reject(new TypeError("tronWeb.utils.isString is not a function")),
          tronWeb: { defaultAddress: { base58: false } },
        },
      },
    };
  }

  test("connects when OneKey answers 4000 to an approval that did connect the account", async () => {
    mockTron(async () => ({}), 4000);

    const wallet = await getWalletMethods(Chain.Tron);

    expect(wallet.address).toBe(TRON_ADDRESS);
  });

  test("returns the original transaction with the wallet signature", async () => {
    const transaction = tronTransaction("0a02abcd");
    mockTron(async (tx) => ({ ...tx, raw_data: { ...tx.raw_data, fee_limit: 1 }, signature: ["sig"] }));

    const wallet = await getWalletMethods(Chain.Tron);
    const signed = await wallet.signTransaction(transaction);

    expect(wallet.address).toBe(TRON_ADDRESS);
    expect(signed).toEqual({ ...transaction, signature: ["sig"] });
  });

  test("rejects a signature over a different transaction", async () => {
    const other = tronTransaction("0a02ffff");
    mockTron(async () => ({ ...other, signature: ["sig"] }));

    const wallet = await getWalletMethods(Chain.Tron);

    await expect(wallet.signTransaction(tronTransaction("0a02abcd"))).rejects.toThrow("different transaction");
  });

  test("rejects a signature when the provider rewrites the transaction it was given", async () => {
    const other = tronTransaction("0a02ffff");
    mockTron(async (tx) => Object.assign(tx, other, { signature: ["sig"] }));
    const transaction = tronTransaction("0a02abcd");
    const original = structuredClone(transaction);

    const wallet = await getWalletMethods(Chain.Tron);

    await expect(wallet.signTransaction(transaction)).rejects.toThrow("different transaction");
    expect(transaction).toEqual(original);
  });
});

describe("OneKey Stellar signer", () => {
  function mockStellar(signer: Keypair, signTransaction) {
    globalThis.window = {
      $onekey: {
        stellar: {
          getAddress: async () => ({ address: signer.publicKey() }),
          getNetwork: async () => ({ network: "mainnet", networkPassphrase: Networks.PUBLIC }),
          signTransaction,
        },
      },
    };
  }

  test("adds the wallet signature to the requested transaction", async () => {
    const keypair = Keypair.random();
    const transaction = stellarPayment(keypair, "1");
    mockStellar(keypair, (xdr) => {
      const tx = TransactionBuilder.fromXDR(xdr, Networks.PUBLIC);
      tx.sign(keypair);
      return Promise.resolve({ signedTxXdr: tx.toXDR() });
    });

    const wallet = await getWalletMethods(Chain.Stellar);
    const signed = await wallet.signTransaction(transaction);

    expect(signed.hash()).toEqual(transaction.hash());
    expect(signed.signatures).toHaveLength(1);
    expect(keypair.verify(transaction.hash(), signed.signatures[0].signature())).toBe(true);
  });

  test("rejects a signature over a different transaction", async () => {
    const keypair = Keypair.random();
    mockStellar(keypair, () => {
      const tx = stellarPayment(keypair, "100");
      tx.sign(keypair);
      return Promise.resolve({ signedTxXdr: tx.toXDR() });
    });

    const wallet = await getWalletMethods(Chain.Stellar);

    await expect(wallet.signTransaction(stellarPayment(keypair, "1"))).rejects.toThrow("different transaction");
  });
});

describe("OneKey Near signer", () => {
  test("sends the encoded transaction to OneKey and returns its hash", async () => {
    const keyPair = KeyPair.fromRandom("ed25519");
    const transaction = createTransaction(
      "alice.near",
      keyPair.getPublicKey(),
      "bob.near",
      1n,
      [actions.transfer(1n)],
      new Uint8Array(32),
    );
    const requests = [];
    globalThis.window = {
      $onekey: {
        jsBridge: {
          request: ({ data, scope }) => {
            requests.push({ ...data, scope });
            if (data.method === "near_requestAccounts") {
              const accounts = [{ accountId: "alice.near", publicKey: keyPair.getPublicKey().toString() }];
              return Promise.resolve({ result: { accounts } });
            }
            if (data.method === "near_network") return Promise.resolve({ result: { networkId: "mainnet" } });
            return Promise.resolve({ result: { transactionHashes: ["near-hash"] } });
          },
        },
      },
    };

    const wallet = await getWalletMethods(Chain.Near);
    const hash = await wallet.signAndBroadcastTransaction(transaction);
    const signRequest = requests.find(({ method }) => method === "near_requestSignTransactions");

    expect(hash).toBe("near-hash");
    expect(signRequest.scope).toBe("near");
    expect(signRequest.params[0].send).toBe(true);
    expect(signRequest.params[0].transactions).toEqual([base64.encode(transaction.encode())]);
  });
});

test("connects Solana through the provider OneKey injects", async () => {
  const address = "4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T";
  globalThis.window = { $onekey: { solana: { connect: async () => ({ publicKey: { toString: () => address } }) } } };

  const wallet = await getWalletMethods(Chain.Solana);

  expect(wallet.address).toBe(address);
});

describe("connectOnekeyWallet", () => {
  const SOLANA_ADDRESS = "4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T";
  const solana = { connect: () => Promise.resolve({ publicKey: { toString: () => SOLANA_ADDRESS } }) };

  function connect(chains: Chain[]) {
    const added = [];
    const result = onekeyWallet.connectOnekeyWallet.connectWallet({ addChain: (wallet) => added.push(wallet) })(chains);
    return { added, result };
  }

  test("stops asking for more chains once the user rejects one", async () => {
    const rejection = Object.assign(new Error("User rejected the request."), { code: 4001 });
    let stellarRequested = false;
    globalThis.window = {
      $onekey: {
        solana: { connect: () => Promise.reject(rejection) },
        stellar: {
          getAddress: () => {
            stellarRequested = true;
            return Promise.resolve({ address: Keypair.random().publicKey() });
          },
        },
      },
    };

    await expect(connect([Chain.Solana, Chain.Stellar]).result).rejects.toBe(rejection);
    expect(stellarRequested).toBe(false);
  });

  test("stops asking for more chains once the user rejects the EVM approval", async () => {
    let stellarRequested = false;
    globalThis.window = {
      $onekey: {
        ethereum: {
          request: ({ method }) =>
            method === "eth_requestAccounts"
              ? Promise.reject(Object.assign(new Error("User rejected the request."), { code: 4001 }))
              : Promise.resolve("0x1"),
        },
        stellar: {
          getAddress: () => {
            stellarRequested = true;
            return Promise.resolve({ address: Keypair.random().publicKey() });
          },
        },
      },
    };

    await expect(connect([Chain.Ethereum, Chain.Stellar]).result).rejects.toMatchObject({ code: "ACTION_REJECTED" });
    expect(stellarRequested).toBe(false);
  });

  test("skips TRON when OneKey refuses for a reason other than a rejection", async () => {
    globalThis.window = {
      $onekey: {
        solana,
        tron: {
          request: ({ method }) =>
            Promise.resolve(method === "tron_accounts" ? [] : { code: 4001, message: "in the request queue" }),
        },
      },
    };
    const { added, result } = connect([Chain.Tron, Chain.Solana]);

    expect(await result).toBe(true);
    expect(added.map(({ chain }) => chain)).toEqual([Chain.Solana]);
  });

  test("skips a chain OneKey refuses to connect and keeps the rest", async () => {
    const freshAddressError = Object.assign(new Error("Connection requires single address mode."), { code: -99999 });
    globalThis.window = { $onekey: { btc: { requestAccounts: () => Promise.reject(freshAddressError) }, solana } };
    const { added, result } = connect([Chain.Bitcoin, Chain.Solana]);

    expect(await result).toBe(true);
    expect(added.map(({ chain }) => chain)).toEqual([Chain.Solana]);
  });

  test("does not treat a TON Connect manifest error as a user rejection", async () => {
    SKConfig.set({ integrations: { tonConnect: { manifestUrl: "https://app.example/manifest.json" } } });
    globalThis.window = {
      $onekey: {
        solana,
        tonconnect: {
          connect: () =>
            Promise.resolve({ event: "connect_error", payload: { code: 3, message: "App manifest content error" } }),
          restoreConnection: () => Promise.reject(new Error("No session")),
        },
      },
    };
    const { added, result } = connect([Chain.Ton, Chain.Solana]);

    try {
      expect(await result).toBe(true);
      expect(added.map(({ chain }) => chain)).toEqual([Chain.Solana]);
    } finally {
      SKConfig.set({ integrations: { tonConnect: undefined } });
    }
  });
});

describe("OneKey message signing", () => {
  const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
  const OTHER_PHRASE = "legal winner thank year wave sausage worth useful legal winner thank yellow";
  const MESSAGE = '{"action":"cancel_and_withdraw","payload":{"orderId":"near-ü"}}';

  async function connectWallets(signerPhrase: string) {
    const bitcoin = await getUtxoToolbox(Chain.Bitcoin, { phrase: PHRASE, scriptType: UTXOScriptType.P2WPKH });
    const bitcoinSigner = await getUtxoToolbox(Chain.Bitcoin, {
      phrase: signerPhrase,
      scriptType: UTXOScriptType.P2WPKH,
    });
    const solanaAddress = await getSolanaToolbox({ phrase: PHRASE }).getAddress();
    const solanaSigner = getSolanaToolbox({ phrase: signerPhrase });
    const tronAddress = await getTronToolbox({ phrase: PHRASE }).getAddress();
    const tronSigner = getTronToolbox({ phrase: signerPhrase });

    globalThis.window = {
      $onekey: {
        btc: {
          getNetwork: async () => "livenet",
          requestAccounts: async () => [await bitcoin.getAddress()],
          signMessage: (message: string, type: string) => {
            expect(type).toBe("ecdsa");
            return bitcoinSigner.signMessage(message);
          },
        },
        solana: {
          connect: async () => ({ publicKey: { toString: () => solanaAddress } }),
          signMessage: async (bytes: Uint8Array) => ({
            signature: base58.decode(await solanaSigner.signMessage(new TextDecoder().decode(bytes))),
          }),
        },
        tron: {
          request: ({ method, params }) => {
            if (method === "tron_accounts") return Promise.resolve([tronAddress]);
            if (method === "signMessageV2")
              return tronSigner.signMessage(new TextDecoder().decode(hex.decode(params[0])));
            return Promise.resolve({ code: 200, message: "" });
          },
        },
      },
    };

    return Promise.all([Chain.Bitcoin, Chain.Solana, Chain.Tron].map((chain) => getWalletMethods(chain)));
  }

  test("returns signatures that prove the connected addresses", async () => {
    const [bitcoin, solana, tron] = await connectWallets(PHRASE);

    for (const wallet of [bitcoin, solana, tron]) expect(wallet.signing.message).toBe(true);
    expect(
      verifyBitcoinSignedMessage({
        address: bitcoin.address,
        chain: Chain.Bitcoin,
        message: MESSAGE,
        signature: await bitcoin.signMessage(MESSAGE),
      }),
    ).toBe(true);
    expect(
      verifySolanaSignedMessage({
        address: solana.address,
        message: MESSAGE,
        signature: await solana.signMessage(MESSAGE),
      }),
    ).toBe(true);
    expect(
      verifyTronSignedMessage({ address: tron.address, message: MESSAGE, signature: await tron.signMessage(MESSAGE) }),
    ).toBe(true);
  });

  test("refuses signatures from another account", async () => {
    for (const wallet of await connectWallets(OTHER_PHRASE)) {
      await expect(wallet.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
    }
  });
});

describe("OneKey TON message signing", () => {
  const SEED = new Uint8Array(32).fill(1, 31);
  const PUBLIC_KEY = createPublicKey(
    createPrivateKey({
      format: "der",
      key: Buffer.concat([hex.decode("302e020100300506032b657004220420"), SEED]),
      type: "pkcs8",
    }),
  )
    .export({ format: "der", type: "spki" })
    .subarray(12);
  const ADDRESS = "0:6e55f7885c3f91f1a62c9bc3fd3d3e6cf8211d3bcdcecbdd0fa5c730de694943";
  const MESSAGE = '{"action":"cancel_and_withdraw","chain":"TON","payload":{"orderId":"abc ü"}}';
  async function getUnusedWallet() {
    const signer = { publicKey: Buffer.from(PUBLIC_KEY), secretKey: Buffer.concat([SEED, PUBLIC_KEY]) };
    const signed = await getTONToolbox({ signer }).signMessage?.(MESSAGE, { domain: "app.example" });
    if (!signed?.walletStateInit) throw new Error("The toolbox returned no state init");
    return { address: signed.address, walletStateInit: signed.walletStateInit };
  }
  const SIGN_DATA = { name: "SignData", types: ["text", "binary", "cell"] };
  const originalFetch = globalThis.fetch;
  const requests: Record<string, any>[] = [];

  afterEach(() => {
    globalThis.fetch = originalFetch;
    requests.length = 0;
    SKConfig.set({ integrations: { tonConnect: undefined } });
  });

  function connectTon({
    account = { address: ADDRESS },
    deployed = true,
    features = [SIGN_DATA],
    reply,
  }: {
    account?: { address: string; walletStateInit?: string };
    deployed?: boolean;
    features?: unknown[];
    reply: (text: string) => object;
  }) {
    SKConfig.set({
      integrations: { tonConnect: { manifestUrl: "https://app.example/manifest.json" } },
      rpcUrls: { [Chain.Ton]: ["https://ton-rpc.test/api/v2/jsonRPC"] },
    });
    // Every RPC call answers get_public_key: the signer's key, or the exit code of a wallet that was never deployed.
    globalThis.fetch = (() =>
      Promise.resolve(
        Response.json({
          ok: true,
          result: deployed
            ? { exit_code: 0, gas_used: 1, stack: [["num", `0x${Buffer.from(PUBLIC_KEY).toString("hex")}`]] }
            : { exit_code: -13, gas_used: 0, stack: [] },
        }),
      )) as typeof fetch;
    globalThis.window = {
      $onekey: {
        tonconnect: {
          deviceInfo: { features: ["SendTransaction", ...features] },
          restoreConnection: () =>
            Promise.resolve({
              event: "connect",
              payload: { items: [{ ...account, name: "ton_addr", network: "-239" }] },
            }),
          send: (request) => {
            requests.push({ ...request, payload: JSON.parse(request.params[0]) });
            return Promise.resolve({ id: request.id, ...reply(requests.at(-1).payload.text) });
          },
        },
      },
    };
    return getWalletMethods(Chain.Ton);
  }

  const signedBy = (seed: Uint8Array, text: string, address = ADDRESS) => ({
    result: signTonData({ address, domain: "localhost:5173", message: text, privateKey: seed, timestamp: 1794279198 }),
  });

  test("signs the text with TON Connect signData and keeps the domain and timestamp the wallet chose", async () => {
    const wallet = await connectTon({ reply: (text) => signedBy(SEED, text) });
    const signature = await wallet.signMessage(MESSAGE);

    expect(wallet.signing.message).toBe(true);
    expect(requests[0]).toMatchObject({ method: "signData", payload: { from: ADDRESS, text: MESSAGE, type: "text" } });
    expect(signature).toMatchObject({ address: ADDRESS, domain: "localhost:5173", timestamp: 1794279198 });
    expect(
      await verifyTonSignedData({ ...signature, address: wallet.address, message: MESSAGE, publicKey: PUBLIC_KEY }),
    ).toBe(true);
  });

  test("refuses a signature from another key or over another text, and reports a rejection as one", async () => {
    const otherKey = await connectTon({ reply: (text) => signedBy(new Uint8Array(32).fill(2), text) });
    await expect(otherKey.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");

    const otherText = await connectTon({ reply: () => signedBy(SEED, "something else") });
    await expect(otherText.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");

    const rejected = await connectTon({ reply: () => ({ error: { code: 300, message: "User declined" } }) });
    await expect(rejected.signMessage(MESSAGE)).rejects.toThrow("core_transaction_user_rejected");
  });

  test("a node that does not answer is not reported as a bad signature", async () => {
    const wallet = await connectTon({ reply: (text) => signedBy(SEED, text) });
    globalThis.fetch = () => Promise.reject(new TypeError("Failed to fetch"));

    await expect(wallet.signMessage(MESSAGE)).rejects.toThrow("helpers_chain_rpc_connection_failed");
  });

  test("signs with a wallet that was never deployed, and only trusts the state init of its own address", async () => {
    const { address: unusedAddress, walletStateInit } = await getUnusedWallet();
    const connectUnused = (address: string, seed: Uint8Array) =>
      connectTon({
        account: { address, walletStateInit },
        deployed: false,
        reply: (text) => signedBy(seed, text, address),
      });

    const unused = await connectUnused(unusedAddress, SEED);
    expect(await unused.signMessage(MESSAGE)).toMatchObject({ address: unusedAddress, walletStateInit });

    const otherKey = await connectUnused(unusedAddress, new Uint8Array(32).fill(2));
    await expect(otherKey.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");

    const otherAddress = await connectUnused(ADDRESS, SEED);
    await expect(otherAddress.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
  });

  test("offers no TON message signing when the wallet does not advertise text signData", async () => {
    const wallet = await connectTon({ features: [{ name: "SignData", types: ["cell"] }], reply: () => ({}) });

    expect(wallet.signing.message).toBe(false);
    expect(wallet.signMessage).toBeUndefined();
  });
});
