import { describe, expect, test } from "bun:test";
import { Chain, WalletOption } from "@swapkit/helpers";
import {
  findReplacedRoute,
  findRouteIndexByBaseProvider,
  getRouteBlock,
  mergeRoutesByProvider,
} from "../route-support";

const blockReason = "memoNotSupported" as const;

describe("getRouteBlock", () => {
  test.each([
    "THORCHAIN",
    "THORCHAIN_STREAMING",
    "MAYACHAIN",
    "MAYACHAIN_STREAMING",
  ])("blocks %s when a Ledger sells ZEC", (provider) => {
    expect(getRouteBlock({ provider, sellChain: Chain.Zcash, walletType: WalletOption.LEDGER })).toBe(blockReason);
  });

  test.each([
    ["a provider that needs no memo", { provider: "NEAR" }],
    ["another chain", { sellChain: Chain.Bitcoin }],
    ["another wallet", { walletType: WalletOption.TREZOR }],
    ["no wallet", { walletType: undefined }],
  ])("allows %s", (_label, change) => {
    const blocked = { provider: "THORCHAIN", sellChain: Chain.Zcash, walletType: WalletOption.LEDGER };
    expect(getRouteBlock({ ...blocked, ...change })).toBeUndefined();
  });
});

describe("mergeRoutesByProvider", () => {
  const recommended = { expectedBuyAmount: 1, providerName: "THORCHAIN", tags: ["RECOMMENDED"] };
  const highest = { expectedBuyAmount: 3, providerName: "THORCHAIN_STREAMING", tags: [] };
  const lowest = { expectedBuyAmount: 2, providerName: "THORCHAIN", tags: [] };

  test("keeps the recommended variant, else the one that pays most", () => {
    expect(mergeRoutesByProvider([highest, recommended])).toEqual([recommended]);
    expect(mergeRoutesByProvider([lowest, highest])).toEqual([highest]);
  });

  test("never hides a usable variant behind a blocked one", () => {
    expect(mergeRoutesByProvider([{ ...recommended, blockReason }, { ...highest, blockReason }, lowest])).toEqual([
      lowest,
    ]);
  });
});

describe("findRouteIndexByBaseProvider", () => {
  test("returns the index of the route whose provider matches", () => {
    const routes = [{ providerName: "THORCHAIN" }, { providerName: "CHAINFLIP" }];

    expect(findRouteIndexByBaseProvider(routes, "CHAINFLIP")).toBe(1);
  });

  test("matches a streaming route by its base provider name", () => {
    const routes = [{ providerName: "MAYACHAIN" }, { providerName: "THORCHAIN_STREAMING" }];

    expect(findRouteIndexByBaseProvider(routes, "THORCHAIN")).toBe(1);
  });

  test("falls back to the first route when the provider is missing", () => {
    const routes = [{ providerName: "THORCHAIN" }, { providerName: null }];

    expect(findRouteIndexByBaseProvider(routes, "MAYACHAIN")).toBe(0);
    expect(findRouteIndexByBaseProvider(routes, null)).toBe(0);
    expect(findRouteIndexByBaseProvider(undefined, "CHAINFLIP")).toBe(0);
  });

  test("skips blocked routes, also the one picked before it was blocked", () => {
    const routes = [{ blockReason, providerName: "THORCHAIN" }, { providerName: "NEAR" }];

    expect(findRouteIndexByBaseProvider(routes, null)).toBe(1);
    expect(findRouteIndexByBaseProvider(routes, "THORCHAIN")).toBe(1);
  });

  test("shows the first route when every route is blocked", () => {
    const routes = [
      { blockReason, providerName: "THORCHAIN" },
      { blockReason, providerName: "MAYACHAIN" },
    ];

    expect(findRouteIndexByBaseProvider(routes, "MAYACHAIN")).toBe(0);
  });
});

describe("findReplacedRoute", () => {
  const thorchain = { providerName: "THORCHAIN", route: { routeId: "a" } };
  const near = { providerName: "NEAR", route: { routeId: "b" } };
  const blocked = { ...thorchain, blockReason };

  test("finds the shown route once the wallet blocks it", () => {
    expect(findReplacedRoute({ routes: [blocked, near], selectedRouteId: "b", shownRouteId: "a" })).toBe(blocked);
  });

  test.each([
    ["the user picked another route", { routes: [thorchain, near], selectedRouteId: "b", shownRouteId: "a" }],
    ["a new quote arrived", { routes: [blocked, near], selectedRouteId: "b", shownRouteId: "old" }],
    ["no route is left to switch to", { routes: [blocked], selectedRouteId: "a", shownRouteId: "a" }],
    [
      "the route that takes its place is blocked too",
      { routes: [{ ...near, blockReason }, blocked], selectedRouteId: "b", shownRouteId: "a" },
    ],
  ])("stays quiet when %s", (_label, params) => {
    expect(findReplacedRoute(params)).toBeUndefined();
  });
});
