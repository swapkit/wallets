import { describe, expect, test } from "bun:test";
import { SKConfig, WalletOption } from "@swapkit/helpers";
import { canConnectTon, getTonConnectWallet } from "../src/helpers/tonConnect";
import type { TonConnectBridge } from "../src/types";

const RAW_ADDRESS = `0:${"ab".repeat(32)}`;

function connectedBridge() {
  const sent: unknown[] = [];
  const bridge = {
    connect: () => Promise.reject(new Error("not expected")),
    restoreConnection: () =>
      Promise.resolve({
        event: "connect",
        payload: { items: [{ address: RAW_ADDRESS, name: "ton_addr", network: "-239" }] },
      }),
    send: (request: unknown) => {
      sent.push(request);
      return Promise.resolve({ id: "1", result: "" });
    },
  } as unknown as TonConnectBridge;
  return { bridge, sent };
}

describe("TON Connect wallets in extensions", () => {
  test("refuse a transaction without messages before asking the wallet", async () => {
    const { bridge, sent } = connectedBridge();
    const wallet = await getTonConnectWallet({
      bridge,
      mainnetOnlyError: () => new Error("mainnet only") as never,
      noAccountError: () => new Error("no account") as never,
      wallet: WalletOption.TRUSTWALLET_WEB,
    });

    await expect(wallet.signAndBroadcastTransaction([])).rejects.toMatchObject({ errorKey: "wallet_missing_params" });
    await expect(wallet.signAndBroadcastTransaction({ messages: [] })).rejects.toMatchObject({
      errorKey: "wallet_missing_params",
    });
    expect(sent).toEqual([]);
  });

  test("offer TON only when the wallet has a bridge and the integrator set a manifest", () => {
    const { bridge } = connectedBridge();

    SKConfig.set({ integrations: { tonConnect: undefined } });
    expect(canConnectTon(bridge)).toBe(false);

    SKConfig.set({ integrations: { tonConnect: { manifestUrl: "https://app.example/manifest.json" } } });
    expect(canConnectTon(bridge)).toBe(true);
    expect(canConnectTon(undefined)).toBe(false);

    SKConfig.set({ integrations: { tonConnect: undefined } });
  });
});
