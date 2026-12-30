import { Chain, PriorityLabel, ProviderName, WalletOption } from "@swapkit/helpers";
import type { SubmitBlocker } from "./submit-state";

export type RouteBlockReason = "memoNotSupported";

type RouteOption = {
  blockReason?: RouteBlockReason;
  expectedBuyAmount?: number | null;
  providerName: string | null;
  route?: { routeId?: string };
  tags?: string[];
};

const MEMO_PROVIDERS: ReadonlySet<string> = new Set([
  ProviderName.MAYACHAIN,
  ProviderName.MAYACHAIN_STREAMING,
  ProviderName.THORCHAIN,
  ProviderName.THORCHAIN_STREAMING,
]);

const CHAINS_WITHOUT_MEMO: ReadonlyMap<string, ReadonlySet<Chain>> = new Map([
  [WalletOption.LEDGER, new Set([Chain.Zcash])],
]);

export const ROUTE_BLOCK_LABEL = "Not available with Ledger";
export const ALL_ROUTES_BLOCKED_MESSAGE = "Ledger can't sign this ZEC route. Try another asset or wallet.";

export function getRouteBlock({
  provider,
  sellChain,
  walletType,
}: {
  provider: string | null | undefined;
  sellChain: Chain | undefined;
  walletType: string | null | undefined;
}): RouteBlockReason | undefined {
  if (!provider || !sellChain || !walletType) return undefined;
  const isBlocked = MEMO_PROVIDERS.has(provider) && !!CHAINS_WITHOUT_MEMO.get(walletType)?.has(sellChain);
  return isBlocked ? "memoNotSupported" : undefined;
}

export function getRouteBlocker(route: { blockReason?: RouteBlockReason }): SubmitBlocker | undefined {
  return route.blockReason ? { disabled: true, id: route.blockReason, label: ROUTE_BLOCK_LABEL } : undefined;
}

export function baseProviderName(providerName: string | null | undefined) {
  return (providerName || "").replace(/_STREAMING$/, "");
}

function pickBestVariant<T extends RouteOption>(variants: T[]) {
  const recommended = variants.find(({ tags }) => tags?.includes(PriorityLabel.RECOMMENDED));
  if (recommended) return recommended;
  return variants.reduce((a, b) => ((a.expectedBuyAmount ?? 0) > (b.expectedBuyAmount ?? 0) ? a : b));
}

/**
 * Merge streaming and non-streaming routes from the same provider
 * Picks the best one the wallet can sign, based on RECOMMENDED tag or highest expectedBuyAmount
 */
export function mergeRoutesByProvider<T extends RouteOption>(routes: T[]): T[] {
  const grouped = new Map<string, T[]>();
  for (const route of routes) {
    const baseProvider = baseProviderName(route.providerName);
    grouped.set(baseProvider, [...(grouped.get(baseProvider) ?? []), route]);
  }

  return [...grouped.values()].map((variants) => {
    const usable = variants.filter(({ blockReason }) => !blockReason);
    return pickBestVariant(usable.length > 0 ? usable : variants);
  });
}

export function findRouteIndexByBaseProvider(
  routes: Pick<RouteOption, "blockReason" | "providerName">[] | undefined,
  provider: string | null,
) {
  if (!routes) return 0;
  const selected = routes.findIndex(
    ({ blockReason, providerName }) => !blockReason && baseProviderName(providerName) === provider,
  );
  if (selected !== -1) return selected;
  return Math.max(
    0,
    routes.findIndex(({ blockReason }) => !blockReason),
  );
}

/** The route shown before, when the same quote now has it blocked and a usable one took its place. */
export function findReplacedRoute<T extends RouteOption>({
  routes,
  selectedRouteId,
  shownRouteId,
}: {
  routes: T[] | undefined;
  selectedRouteId: string | undefined;
  shownRouteId: string | undefined;
}) {
  if (!shownRouteId || !selectedRouteId || shownRouteId === selectedRouteId) return undefined;
  const findBlocked = (routeId: string) =>
    routes?.find(({ blockReason, route }) => !!blockReason && route?.routeId === routeId);
  return findBlocked(selectedRouteId) ? undefined : findBlocked(shownRouteId);
}
