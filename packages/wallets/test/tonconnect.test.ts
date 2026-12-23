import { afterEach, describe, expect, it } from "bun:test";
import { createPrivateKey, createPublicKey } from "node:crypto";
import { AssetValue, Chain, SKConfig, SwapKitError, WalletOption } from "@swapkit/helpers";
import { getTONToolbox, signTonData, verifyTonSignedData } from "@swapkit/toolboxes/ton";
import { Address, beginCell } from "@ton/core";
import type { TonConnectUI } from "@tonconnect/ui";

import { getWalletForChain } from "../src/tonconnect/helpers";
import "../src/tonconnect/register";
import { resolveManifestUrl, sendTonConnectTransaction, toFriendlyDestination } from "../src/tonconnect/walletMethods";

const RAW_ADDRESS = "0:83dfd552e63729b472fcbcc8c45ebcc6691702558b68ec7527e1ba403a0f31a8";
const BOUNCEABLE = Address.parse(RAW_ADDRESS).toString({ bounceable: true, urlSafe: true });
const NON_BOUNCEABLE = Address.parse(RAW_ADDRESS).toString({ bounceable: false, urlSafe: true });
const VALID_BOC = beginCell().endCell().toBoc().toString("base64");

function makeFakeTonConnectUI(sentRequests: { address: string }[][]) {
  return {
    connected: true,
    sendTransaction: (request: { messages: { address: string }[] }) => {
      sentRequests.push(request.messages);
      return Promise.resolve({ boc: VALID_BOC });
    },
  } as unknown as TonConnectUI;
}

describe("WalletOption", () => {
  it("registers TON_CONNECT in the extensible WalletOption registry", () => {
    expect(WalletOption.TON_CONNECT).toBe("TON_CONNECT");
  });
});

describe("resolveManifestUrl", () => {
  const CONFIG_URL = "https://config.example/tonconnect-manifest.json";
  const SK_URL = "https://skconfig.example/tonconnect-manifest.json";
  const setSkManifest = (manifestUrl?: string) =>
    SKConfig.set({ integrations: { tonConnect: manifestUrl ? { manifestUrl } : undefined } } as never);

  afterEach(() => setSkManifest());

  it("reads the manifest URL from SKConfig integrations", () => {
    setSkManifest(SK_URL);
    expect(resolveManifestUrl()).toBe(SK_URL);
  });

  it("prefers an explicitly passed manifest URL over SKConfig", () => {
    setSkManifest(SK_URL);
    expect(resolveManifestUrl({ manifestUrl: CONFIG_URL })).toBe(CONFIG_URL);
  });

  it("returns undefined when neither source is configured", () => {
    expect(resolveManifestUrl()).toBeUndefined();
  });
});

describe("toFriendlyDestination", () => {
  it("converts raw-form destinations to the BOUNCEABLE friendly form (toolbox convention)", () => {
    const friendly = toFriendlyDestination(RAW_ADDRESS, Address);

    expect(friendly).toBe(BOUNCEABLE);
    expect(Address.parseFriendly(friendly).isBounceable).toBe(true);
  });

  it("keeps already-friendly addresses untouched, preserving the caller's bounce flag", () => {
    expect(toFriendlyDestination(NON_BOUNCEABLE, Address)).toBe(NON_BOUNCEABLE);
    expect(toFriendlyDestination(BOUNCEABLE, Address)).toBe(BOUNCEABLE);
  });
});

describe("sendTonConnectTransaction", () => {
  it("normalizes raw destinations to bounceable friendly form in the wallet request", async () => {
    const sent: { address: string }[][] = [];
    const hash = await sendTonConnectTransaction({
      tonConnectUI: makeFakeTonConnectUI(sent),
      transaction: { messages: [{ address: RAW_ADDRESS, amount: "1" }] },
    });

    expect(sent[0]?.[0]?.address).toBe(BOUNCEABLE);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("rejects sweep sendMode on the object transaction shape", () => {
    expect(
      sendTonConnectTransaction({
        tonConnectUI: makeFakeTonConnectUI([]),
        transaction: { messages: [{ address: RAW_ADDRESS, amount: "1" }], sendMode: 128 },
      }),
    ).rejects.toBeInstanceOf(SwapKitError);
  });

  it("rejects sweep sendMode carried on the legacy bare-array shape", () => {
    expect(
      sendTonConnectTransaction({
        tonConnectUI: makeFakeTonConnectUI([]),
        transaction: [{ address: RAW_ADDRESS, amount: "1", sendMode: 128 }],
      }),
    ).rejects.toBeInstanceOf(SwapKitError);
  });

  it("rejects send modes the wallet would not honour", async () => {
    const sent: { address: string }[][] = [];
    await expect(
      sendTonConnectTransaction({
        tonConnectUI: makeFakeTonConnectUI(sent),
        transaction: { messages: [{ address: RAW_ADDRESS, amount: "1" }], sendMode: 0 },
      }),
    ).rejects.toBeInstanceOf(SwapKitError);
    expect(sent).toHaveLength(0);
  });

  it("rejects empty message lists", () => {
    expect(
      sendTonConnectTransaction({ tonConnectUI: makeFakeTonConnectUI([]), transaction: [] }),
    ).rejects.toBeInstanceOf(SwapKitError);
  });
});

describe("TON Connect transfer", () => {
  it("rejects a TON balance sweep before reaching the wallet", async () => {
    const sent: { address: string }[][] = [];
    const wallet = await getWalletForChain({
      address: NON_BOUNCEABLE,
      chain: Chain.Ton,
      config: {},
      tonConnectUI: makeFakeTonConnectUI(sent),
    });

    await expect(
      wallet.transfer({
        assetValue: AssetValue.from({ chain: Chain.Ton, value: "1" }),
        recipient: RAW_ADDRESS,
        sweep: true,
      }),
    ).rejects.toBeInstanceOf(SwapKitError);
    expect(sent).toHaveLength(0);
  });
});

describe("TON Connect message signing", () => {
  const SEED = new Uint8Array(32).fill(1, 31);
  const PUBLIC_KEY = createPublicKey(
    createPrivateKey({
      format: "der",
      key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), SEED]),
      type: "pkcs8",
    }),
  )
    .export({ format: "der", type: "spki" })
    .subarray(12);
  const MESSAGE = '{"action":"cancel_and_withdraw","chain":"TON","payload":{"orderId":"abc ü"}}';
  async function getUnusedWallet() {
    const signer = { publicKey: Buffer.from(PUBLIC_KEY), secretKey: Buffer.concat([SEED, PUBLIC_KEY]) };
    const signed = await getTONToolbox({ signer }).signMessage?.(MESSAGE, { domain: "app.example" });
    if (!signed?.walletStateInit) throw new Error("The toolbox returned no state init");
    return { address: signed.address, walletStateInit: signed.walletStateInit };
  }
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function connect(
    features: unknown[],
    seed = SEED,
    { address = RAW_ADDRESS, walletStateInit }: { address?: string; walletStateInit?: string } = {},
  ) {
    SKConfig.set({ rpcUrls: { [Chain.Ton]: ["https://ton-rpc.test/api/v2/jsonRPC"] } });
    // Every RPC call answers get_public_key: the signer's key, or the exit code of a wallet that was never deployed.
    globalThis.fetch = (() =>
      Promise.resolve(
        Response.json({
          ok: true,
          result: walletStateInit
            ? { exit_code: -13, gas_used: 0, stack: [] }
            : { exit_code: 0, gas_used: 1, stack: [["num", `0x${PUBLIC_KEY.toString("hex")}`]] },
        }),
      )) as unknown as typeof fetch;
    const tonConnectUI = {
      account: { address, walletStateInit },
      connected: true,
      signData: ({ from, text }: { from?: string; text: string }) => {
        expect(from).toBe(address);
        return Promise.resolve(
          signTonData({ address, domain: "app.example", message: text, privateKey: seed, timestamp: 1794279198 }),
        );
      },
      wallet: { device: { features: ["SendTransaction", ...features] } },
    } as unknown as TonConnectUI;
    return getWalletForChain({
      address: Address.parse(address).toString({ bounceable: false, urlSafe: true }),
      chain: Chain.Ton,
      config: {},
      tonConnectUI,
    });
  }

  it("returns a TON Connect signature that verifies for the connected address", async () => {
    const wallet = await connect([{ name: "SignData", types: ["text"] }]);
    const signature = await wallet.signMessage?.(MESSAGE);

    expect(wallet.signing.message).toBe(true);
    expect(signature).toMatchObject({ address: RAW_ADDRESS, domain: "app.example", timestamp: 1794279198 });
    expect(
      signature &&
        (await verifyTonSignedData({ ...signature, address: NON_BOUNCEABLE, message: MESSAGE, publicKey: PUBLIC_KEY })),
    ).toBe(true);
  });

  it("signs with a wallet that was never deployed, and only trusts the state init of its own address", async () => {
    const features = [{ name: "SignData", types: ["text"] }];
    const unusedWallet = await getUnusedWallet();
    const unused = await connect(features, SEED, unusedWallet);
    expect(await unused.signMessage?.(MESSAGE)).toMatchObject(unusedWallet);

    const otherAddress = await connect(features, SEED, { walletStateInit: unusedWallet.walletStateInit });
    await expect(otherAddress.signMessage?.(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
  });

  it("refuses a signature from another key and offers nothing without text signData", async () => {
    const otherKey = await connect([{ name: "SignData", types: ["text"] }], new Uint8Array(32).fill(2));
    await expect(otherKey.signMessage?.(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");

    const noText = await connect([{ name: "SignData", types: ["cell"] }]);
    expect(noText.signing.message).toBe(false);
    expect(noText.signMessage).toBeUndefined();
  });
});
