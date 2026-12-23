import { afterAll, beforeEach, describe, expect, spyOn, test } from "bun:test";

import "../../__tests__/setup-dom";

import { Chain, SwapKitApi, swapKitConfigStore } from "@swapkit/helpers";
import { NuqsAdapter } from "nuqs/adapters/react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { SwapKitQueryClientProvider } from "../../lib/query-client";
import { resetWidgetFormStore, useWidgetFormStore } from "../../stores/widget-form-store";
import { SwapKitConfigProvider } from "../../swapkit-config-context";
import { useAssetPair } from "../use-asset-pair";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const USDT = "ETH.USDT-0XDAC17F958D2EE523A2206206994597C13D831EC7";
const UNLISTED = "ETH.FAKE-0X000000000000000000000000000000000000DEAD";

let listedTokens: string[] = [USDT];
let failLookup = false;
let pendingLookup: Promise<void> | null = null;

const searchTokensSpy = spyOn(SwapKitApi, "searchTokens").mockImplementation((async () => {
  await pendingLookup;
  if (failLookup) throw new Error("search down");
  return { tokens: listedTokens.map((identifier) => ({ decimals: 6, identifier, ticker: "T" })) };
}) as unknown as typeof SwapKitApi.searchTokens);

const { apiKeys } = swapKitConfigStore.getState();
swapKitConfigStore.setState({ apiKeys: { ...apiKeys, swapKit: "test-api-key" } });

afterAll(() => {
  searchTokensSpy.mockRestore();
  swapKitConfigStore.setState({ apiKeys });
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

type PairProps = Omit<Parameters<typeof useAssetPair>[0], "syncUrl">;

function mountPair(initialProps: PairProps = {}, initialChains?: Chain[]) {
  const result: { current?: ReturnType<typeof useAssetPair> } = {};
  function Probe(props: PairProps) {
    result.current = useAssetPair({ ...props, syncUrl: false });
    return null;
  }

  const root = createRoot(document.createElement("div"));
  const render = (props: PairProps, chains = initialChains) =>
    act(() => {
      root.render(
        <NuqsAdapter>
          <SwapKitQueryClientProvider>
            <SwapKitConfigProvider chains={chains}>
              <Probe {...props} />
            </SwapKitConfigProvider>
          </SwapKitQueryClientProvider>
        </NuqsAdapter>,
      );
    });
  render(initialProps);
  return { rerender: render, result, unmount: () => act(() => root.unmount()) };
}

describe("useAssetPair without URL sync", () => {
  beforeEach(() => {
    resetWidgetFormStore();
    listedTokens = [USDT];
    failLookup = false;
    pendingLookup = null;
  });

  test("keeps the pair and the pending operation when the panel remounts", () => {
    const first = mountPair();
    const defaultInput = first.result.current?.inputAsset;

    act(() => {
      first.result.current?.setInputAsset("ETH.ETH");
      first.result.current?.setAmount("1.5");
    });
    expect(useWidgetFormStore.getState().startOperation("swap")).toBe(true);
    first.unmount();

    const second = mountPair();
    expect(second.result.current?.inputAsset).toBe("ETH.ETH");
    expect(second.result.current?.amount).toBe("1.5");
    expect(useWidgetFormStore.getState().startOperation("swap")).toBe(false);
    second.unmount();

    resetWidgetFormStore();
    const fresh = mountPair();
    expect(fresh.result.current?.inputAsset).toBe(defaultInput);
    expect(fresh.result.current?.amount).toBe("");
    expect(useWidgetFormStore.getState().pendingOperation).toBeNull();
    fresh.unmount();
  });

  test("applies a changed asset prop over a pick but keeps the pick when the panel remounts", async () => {
    const first = mountPair({ initialInputAsset: "BTC.BTC" });
    act(() => first.result.current?.setInputAsset("ETH.ETH"));
    first.rerender({ initialInputAsset: "BTC.BTC" });
    expect(first.result.current?.inputAsset).toBe("ETH.ETH");

    first.rerender({ initialInputAsset: USDT });
    await settle();
    expect(first.result.current?.inputAsset).toBe(USDT);

    act(() => first.result.current?.setInputAsset("ETH.ETH"));
    first.unmount();

    const second = mountPair({ initialInputAsset: USDT });
    expect(second.result.current?.inputAsset).toBe("ETH.ETH");
    second.unmount();
  });

  test("selects an incoming token only once the API lists it", async () => {
    const listed = mountPair({ initialInputAsset: USDT });
    expect(listed.result.current?.inputAsset).toBe("");
    await settle();
    expect(listed.result.current?.inputAsset).toBe(USDT);
    listed.unmount();

    resetWidgetFormStore();
    const unlisted = mountPair({ initialInputAsset: UNLISTED, initialOutputAsset: "NOT_AN_ASSET" });
    await settle();
    expect(unlisted.result.current?.inputAsset).toBe("");
    expect(unlisted.result.current?.inputAssetChain).toBeUndefined();
    expect(unlisted.result.current?.outputAsset).toBe("");

    act(() => unlisted.result.current?.setInputAsset(UNLISTED));
    expect(unlisted.result.current?.inputAsset).toBe(UNLISTED);
    unlisted.unmount();
  });

  test("keeps an incoming token when the lookup itself fails", async () => {
    failLookup = true;
    const pair = mountPair({ initialOutputAsset: "ETH.USDC-0XA0B86991C6218B36C1D19D4A2E9EB0CE3606EB48" });
    await settle();
    expect(pair.result.current?.outputAsset).toBe("ETH.USDC-0XA0B86991C6218B36C1D19D4A2E9EB0CE3606EB48");
    pair.unmount();
  });

  test("keeps a token picked in the widget when its earlier lookup comes back empty", async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    pendingLookup = promise;
    const pair = mountPair({ initialInputAsset: UNLISTED });

    act(() => pair.result.current?.setInputAsset(UNLISTED));
    resolve();
    await settle();
    expect(pair.result.current?.inputAsset).toBe(UNLISTED);
    pair.unmount();
  });

  test("moves a side set to the old default to the new one when the allowed chains change", () => {
    const oldDefault = "ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7";
    const pair = mountPair({ initialOutputAsset: oldDefault }, [Chain.Bitcoin, Chain.Ethereum]);
    expect(pair.result.current?.outputAsset).toBe(oldDefault);

    pair.rerender({ initialOutputAsset: oldDefault }, [Chain.Ethereum]);
    expect(pair.result.current?.outputAsset).toBe("ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
    pair.unmount();
  });
});
