import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";

import "./setup-dom";

import { base58, hex } from "@scure/base";
import { Chain, type Eip1193Provider, SKConfig, swapKitConfigStore, WalletOption } from "@swapkit/helpers";
import * as pluginsModule from "@swapkit/plugins";
import { createBlockbookUtxoProvider } from "@swapkit/toolboxes/utxo";
import { encryptToKeyStore, generatePhrase } from "@swapkit/wallet-keystore";
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { SwapKitQueryClientProvider } from "../lib/query-client";
import { useSwapKit, useSwapKitStore } from "../swapkit-context";

const PASSWORD = "load-swapkit-test";
const walletOptions = [WalletOption.KEYSTORE];
const extensionWalletOptions = [WalletOption.KEYSTORE, WalletOption.EIP6963];

const wait = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

let hook: ReturnType<typeof useSwapKit>;

function Probe() {
  hook = useSwapKit();
  return null;
}

const originalFetch = globalThis.fetch;
const originalApiUrl = SKConfig.get("envs").apiUrl;
const originalChains = SKConfig.get("chains");
const originalUtxoDataProviders = SKConfig.get("utxoDataProviders");
// Balance and price requests answer empty, so connecting a wallet stays offline
const respondEmpty = (async () => Response.json([])) as unknown as typeof fetch;
let root: Root;
let container: HTMLDivElement;

beforeAll(async () => {
  globalThis.fetch = respondEmpty;

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  root.render(React.createElement(SwapKitQueryClientProvider, null, React.createElement(Probe)));
  await wait();
});

const heldReleases: Array<() => void> = [];

afterEach(() => {
  for (const release of heldReleases.splice(0)) release();
  globalThis.fetch = respondEmpty;
});

afterAll(() => {
  hook.disconnectWallet();
  useSwapKitStore.getState().setSwapKit(null);
  SKConfig.setEnv("apiUrl", originalApiUrl);
  swapKitConfigStore.setState({ chains: originalChains, utxoDataProviders: originalUtxoDataProviders });
  root.unmount();
  container.remove();
  globalThis.fetch = originalFetch;
});

async function bitcoinKeystoreFile() {
  const keystore = await encryptToKeyStore(generatePhrase(12), PASSWORD);
  return { chains: [Chain.Bitcoin], file: new File([], "keystore.txt"), keystore };
}

async function connectBitcoinKeystore() {
  await hook.connectKeystore(await bitcoinKeystoreFile(), PASSWORD);
  await wait();

  expect(hook.isWalletConnected).toBe(true);
  expect(hook.connectedWallets.has(Chain.Bitcoin)).toBe(true);
}

function expectBitcoinKeystoreConnected() {
  expect(hook.isWalletConnected).toBe(true);
  expect(hook.walletType).toBe(WalletOption.KEYSTORE);
  expect(hook.connectedWallets.has(Chain.Bitcoin)).toBe(true);
  expect(hook.canSwitchKeystoreDerivation(Chain.Bitcoin)).toBe(true);
}

function switchBitcoinDerivation() {
  return hook.switchKeystoreDerivation({ chain: Chain.Bitcoin, derivationPath: [84, 0, 0, 0, 1], password: PASSWORD });
}

// `reached` resolves when a request starts waiting; the request continues only once `release` runs
function holdUntilReleased() {
  let reach = () => {};
  const reached = new Promise<void>((resolve) => {
    reach = resolve;
  });
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  heldReleases.push(release);

  return {
    reached,
    release,
    waitForRelease: () => {
      reach();
      return released;
    },
  };
}

// A connection sends no request before it loads balances, so the first held request is a balance request
function holdBalanceRequests() {
  const hold = holdUntilReleased();
  globalThis.fetch = (async () => {
    await hold.waitForRelease();
    return Response.json([]);
  }) as unknown as typeof fetch;
  return hold;
}

// An injected EVM extension that approves the connection once `approve` resolves
function extensionProvider(approve: () => Promise<void> = async () => {}) {
  const address = "0x0000000000000000000000000000000000000001";

  return {
    request: async ({ method }: { method: string }) => {
      if (method === "eth_requestAccounts") await approve();
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [address];
      if (method === "eth_chainId") return "0x1";
      if (method === "net_version") return "1";
      throw new Error(`Unexpected ${method} request`);
    },
  } as Eip1193Provider;
}

// The store's data without the client and the refresh counter, which every client change moves
function connectionState() {
  const { swapKit: _, walletRefreshKey: __, ...state } = useSwapKitStore.getState();
  return Object.fromEntries(Object.entries(state).filter(([, value]) => typeof value !== "function"));
}

let configChanges = 0;

function loadWithChangedConfig(options: WalletOption[]) {
  configChanges += 1;
  return hook.loadSwapKit({
    config: { envs: { apiUrl: `https://api-${configChanges}.example.test` } },
    walletOptions: options,
  });
}

describe("loadSwapKit", () => {
  test.each([
    ["an unchanged config", { envs: { apiUrl: "https://api-unchanged.example.test" } }],
    // `SKConfig.set` appends `chains`, so each call with this config lists them again
    ["a config that lists chains", { chains: [Chain.Bitcoin], envs: { apiUrl: "https://api-chains.example.test" } }],
  ])(
    "loading again with %s keeps the client and its connected wallet",
    async (_, config) => {
      // The widget's two loads on mount, like the two effects of StrictMode, can start before the first client is built
      const [client, concurrent] = await Promise.all([
        hook.loadSwapKit({ config, walletOptions }),
        hook.loadSwapKit({ config, walletOptions }),
      ]);
      await wait();
      await connectBitcoinKeystore();

      // A remount loads again after the wallet has connected
      const reloaded = await hook.loadSwapKit({ config, walletOptions });
      await wait();

      expect(concurrent).toBe(client);
      expect(reloaded).toBe(client);
      expect(hook.swapKit).toBe(client);
      expect(hook.isWalletConnected).toBe(true);
      expect(hook.connectedWallets.has(Chain.Bitcoin)).toBe(true);
      expect(hook.walletType).toBe(WalletOption.KEYSTORE);
      expect(hook.canSwitchKeystoreDerivation(Chain.Bitcoin)).toBe(true);
    },
    20_000,
  );

  test("a config change builds a new client and no longer reports the old client's wallet", async () => {
    const client = await hook.loadSwapKit({ walletOptions });
    await wait();
    await connectBitcoinKeystore();

    const rebuilt = await hook.loadSwapKit({ config: { envs: { apiUrl: "https://api.example.test" } }, walletOptions });
    await wait();

    expect(rebuilt).not.toBe(client);
    expect(hook.swapKit).toBe(rebuilt);
    expect(Object.keys(rebuilt.getAllWallets())).toEqual([]);
    expect(hook.isWalletConnected).toBe(false);
    expect(hook.walletType).toBeNull();
    expect(hook.connectedWallets.size).toBe(0);
    expect(hook.derivationPaths).toEqual({});
    expect(hook.canSwitchKeystoreDerivation(Chain.Bitcoin)).toBe(false);
  }, 20_000);

  test("a load that finishes after a newer client has connected a wallet leaves that client in place", async () => {
    const loadPlugins = pluginsModule.loadDefaultPlugins;
    const pluginsLoading = holdUntilReleased();
    // Only the first load, the older one, waits while its plugins load
    const pluginsSpy = spyOn(pluginsModule, "loadDefaultPlugins").mockImplementationOnce(async () => {
      await pluginsLoading.waitForRelease();
      return loadPlugins();
    });

    try {
      const older = loadWithChangedConfig(walletOptions);
      await pluginsLoading.reached;
      const newer = await loadWithChangedConfig(walletOptions);
      await wait();
      await connectBitcoinKeystore();

      pluginsLoading.release();

      expect(await older).toBe(newer);
      await wait();
      expect(hook.swapKit).toBe(newer);
      expect(hook.isWalletConnected).toBe(true);
      expect(hook.connectedWallets.has(Chain.Bitcoin)).toBe(true);
      // Loading again with the newer config finds the client the store holds
      expect(await hook.loadSwapKit({ walletOptions })).toBe(newer);
    } finally {
      pluginsSpy.mockRestore();
    }
  }, 20_000);

  test("disconnecting a wallet and replacing its client leave the same connection state", async () => {
    await hook.loadSwapKit({ walletOptions });
    await wait();
    await connectBitcoinKeystore();
    const connected = connectionState();

    await loadWithChangedConfig(walletOptions);
    await wait();
    const afterReplacing = connectionState();

    await connectBitcoinKeystore();
    hook.disconnectWallet();
    await wait();
    const afterDisconnecting = connectionState();

    expect(afterReplacing).not.toEqual(connected);
    expect(afterDisconnecting).toEqual(afterReplacing);
    expect(afterDisconnecting).toMatchObject({
      derivationPaths: {},
      forcedScriptTypes: {},
      isWalletConnected: false,
      keystores: {},
      walletType: null,
    });
  }, 20_000);

  // Each row changes the config, which replaces the client, at a different point of a connection
  test.each([
    [
      "a keystore connection whose client is replaced before its wallet connects",
      async () => {
        await hook.loadSwapKit({ walletOptions });
        await wait();
        const keystoreFile = await bitcoinKeystoreFile();

        // A connection keeps the client it started with, so this one connects its wallet after the replacement
        const { connectKeystore } = hook;
        const rebuilt = await loadWithChangedConfig(walletOptions);

        return { connecting: connectKeystore(keystoreFile, PASSWORD), rebuilt };
      },
    ],
    [
      "a keystore connection whose client is replaced while its balances load",
      async () => {
        await hook.loadSwapKit({ walletOptions });
        await wait();
        const balances = holdBalanceRequests();

        const connecting = hook.connectKeystore(await bitcoinKeystoreFile(), PASSWORD);
        await balances.reached;
        const rebuilt = await loadWithChangedConfig(walletOptions);
        balances.release();

        return { connecting, rebuilt };
      },
    ],
    [
      "an extension connection whose client is replaced while its approval prompt is open",
      async () => {
        await hook.loadSwapKit({ walletOptions: extensionWalletOptions });
        await wait();
        const approval = holdUntilReleased();

        const connecting = hook.connectWallet(WalletOption.EIP6963, [Chain.Ethereum], {
          eip6963Provider: extensionProvider(approval.waitForRelease),
        });
        await approval.reached;
        const rebuilt = await loadWithChangedConfig(extensionWalletOptions);
        approval.release();

        return { connecting, rebuilt };
      },
    ],
    [
      "an extension connection whose client is replaced while its balances load",
      async () => {
        await hook.loadSwapKit({ walletOptions: extensionWalletOptions });
        await wait();
        const balances = holdBalanceRequests();

        const connecting = hook.connectWallet(WalletOption.EIP6963, [Chain.Ethereum], {
          eip6963Provider: extensionProvider(),
        });
        await balances.reached;
        const rebuilt = await loadWithChangedConfig(extensionWalletOptions);
        balances.release();

        return { connecting, rebuilt };
      },
    ],
    [
      "a derivation switch whose client is replaced while its wallet connects",
      async () => {
        const client = await hook.loadSwapKit({ walletOptions });
        await wait();
        await connectBitcoinKeystore();
        const connection = holdUntilReleased();
        const connectKeystore = client.connectKeystore;
        spyOn(client, "connectKeystore").mockImplementationOnce(async (...args) => {
          await connection.waitForRelease();
          return connectKeystore?.(...args);
        });

        const connecting = switchBitcoinDerivation();
        await connection.reached;
        const rebuilt = await loadWithChangedConfig(walletOptions);
        connection.release();

        return { connecting, rebuilt };
      },
    ],
    [
      "a derivation switch whose client is replaced while its balances load",
      async () => {
        await hook.loadSwapKit({ walletOptions });
        await wait();
        await connectBitcoinKeystore();
        const balances = holdBalanceRequests();

        const connecting = switchBitcoinDerivation();
        await balances.reached;
        const rebuilt = await loadWithChangedConfig(walletOptions);
        balances.release();

        return { connecting, rebuilt };
      },
    ],
    [
      "a Ledger derivation switch whose client is replaced while the device connects",
      async () => {
        const client = await hook.loadSwapKit({ walletOptions });
        await wait();
        await connectBitcoinKeystore();
        const getWallet = client.getWallet.bind(client);
        spyOn(client, "getWallet").mockImplementation(((chain: Chain) => ({
          ...getWallet(chain),
          walletType: WalletOption.LEDGER,
        })) as typeof client.getWallet);
        const connection = holdUntilReleased();
        Object.assign(client, { connectLedger: () => connection.waitForRelease() });

        const connecting = hook.switchDeviceDerivation({ chain: Chain.Bitcoin, derivationPath: [84, 0, 0, 0, 1] });
        await connection.reached;
        const rebuilt = await loadWithChangedConfig(walletOptions);
        connection.release();

        return { connecting, rebuilt };
      },
    ],
  ])(
    "%s fails and leaves the new client disconnected",
    async (_, startAndReplaceClient) => {
      const { connecting, rebuilt } = await startAndReplaceClient();

      await expect(connecting).rejects.toThrow("Please connect again");
      await wait();

      expect(hook.swapKit).toBe(rebuilt);
      expect(hook.isWalletConnected).toBe(false);
      expect(hook.walletType).toBeNull();
      expect(hook.derivationPaths).toEqual({});
      expect(hook.forcedScriptTypes).toEqual({});
      expect(useSwapKitStore.getState().keystores).toEqual({});
    },
    20_000,
  );

  // The extension connection of the replaced client fails once the new client has connected its own wallet
  describe("a connection that fails after its client was replaced", () => {
    async function holdExtensionApprovalThenReplaceClient() {
      await hook.loadSwapKit({ walletOptions: extensionWalletOptions });
      await wait();
      const approval = holdUntilReleased();

      const connecting = hook.connectWallet(WalletOption.EIP6963, [Chain.Ethereum], {
        eip6963Provider: extensionProvider(approval.waitForRelease),
      });
      await approval.reached;
      const rebuilt = await loadWithChangedConfig(extensionWalletOptions);
      await wait();

      return { approval, connecting, rebuilt };
    }

    test("leaves the wallet the new client connected in the meantime connected", async () => {
      const { approval, connecting, rebuilt } = await holdExtensionApprovalThenReplaceClient();
      await connectBitcoinKeystore();

      approval.release();
      await expect(connecting).rejects.toThrow("Please connect again");
      await wait();

      expect(hook.swapKit).toBe(rebuilt);
      expectBitcoinKeystoreConnected();
      expect(hook.isConnectingWallet).toBe(false);
    }, 20_000);

    test("leaves the new client connecting until its own connection ends", async () => {
      const { approval, connecting } = await holdExtensionApprovalThenReplaceClient();
      // The replaced client's connection still waits, but the new client is not connecting
      expect(useSwapKitStore.getState().isConnectingWallet).toBe(false);

      const balances = holdBalanceRequests();
      const connectingNewClient = hook.connectKeystore(await bitcoinKeystoreFile(), PASSWORD);
      await balances.reached;
      expect(useSwapKitStore.getState().isConnectingWallet).toBe(true);

      approval.release();
      await expect(connecting).rejects.toThrow("Please connect again");
      await wait();
      expect(useSwapKitStore.getState().isConnectingWallet).toBe(true);

      balances.release();
      await connectingNewClient;
      await wait();

      expect(hook.isConnectingWallet).toBe(false);
      expectBitcoinKeystoreConnected();
    }, 20_000);

    test("leaves the new client alone when it starts from the replaced client's hook", async () => {
      await hook.loadSwapKit({ walletOptions: extensionWalletOptions });
      await wait();
      const { connectWallet } = hook;
      await loadWithChangedConfig(extensionWalletOptions);
      await wait();
      await connectBitcoinKeystore();

      await expect(
        connectWallet(WalletOption.EIP6963, [Chain.Ethereum], { eip6963Provider: extensionProvider() }),
      ).rejects.toThrow("Please connect again");
      await wait();

      expectBitcoinKeystoreConnected();
      expect(hook.isConnectingWallet).toBe(false);
    }, 20_000);
  });

  test("a keystore switches to a .near name of its current key, and back to the same address", async () => {
    await hook.loadSwapKit({ walletOptions });
    await wait();
    const { keystore } = await bitcoinKeystoreFile();
    await hook.connectKeystore({ chains: [Chain.Near], file: new File([], "keystore.txt"), keystore }, PASSWORD, {
      [Chain.Near]: [44, 397, 1, 0, 0],
    });
    await wait();
    const original = hook.swapKit?.getAddress(Chain.Near) ?? "";
    const public_key = `ed25519:${base58.encode(hex.decode(original))}`;
    globalThis.fetch = (async (_: unknown, init?: RequestInit) =>
      String(init?.body).includes("view_access_key_list")
        ? Response.json({
            id: 1,
            jsonrpc: "2.0",
            result: { keys: [{ access_key: { nonce: 1, permission: "FullAccess" }, public_key }] },
          })
        : Response.json([])) as unknown as typeof fetch;

    await hook.switchKeystoreNearAccount({ accountId: "alice.near", password: PASSWORD });
    expect(hook.swapKit?.getAddress(Chain.Near)).toBe("alice.near");

    await hook.switchKeystoreNearAccount({ password: PASSWORD });
    expect(hook.swapKit?.getAddress(Chain.Near)).toBe(original);
  }, 20_000);

  describe("a UTXO data provider", () => {
    // Two providers for the same chain and URL: they serialise alike but their methods are different functions
    const bitcoinProvider = () =>
      createBlockbookUtxoProvider({ baseUrl: "https://btc.example.test", chain: Chain.Bitcoin });
    const loadWith = (provider: ReturnType<typeof bitcoinProvider>) =>
      hook.loadSwapKit({ config: { utxoDataProviders: { [Chain.Bitcoin]: provider } }, walletOptions });

    afterEach(() => {
      swapKitConfigStore.setState({ utxoDataProviders: originalUtxoDataProviders });
    });

    test("that is replaced builds a new client, and the same one keeps it", async () => {
      const provider = bitcoinProvider();
      const client = await loadWith(provider);

      expect(await loadWith(provider)).toBe(client);

      const replaced = await loadWith(bitcoinProvider());

      expect(replaced).not.toBe(client);
      expect(hook.swapKit).toBe(replaced);
    }, 20_000);
  });
});
