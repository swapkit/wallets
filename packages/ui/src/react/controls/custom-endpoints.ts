import { Chain } from "@swapkit/helpers";
import { ALL_CONTROLLABLE_CHAINS } from "../lib/chain-catalog";
import {
  type BlockbookChain,
  isBlockbookChain,
  isInvalidUrl,
  isKnownChain,
  validBlockbookUrl,
  validBlockchairApiUrl,
  validRpcUrl,
} from "../lib/widget-sdk-config";
import type { ControlsStoreFieldValues } from "../types";

export type EndpointField = "rpcUrls" | "utxoDataProviders";

export type CustomEndpoint =
  | { chain: Chain; field: "rpcUrls"; url: string }
  | { chain: BlockbookChain; field: "utxoDataProviders"; url: string };

export type ApiKeysRpcsValues = {
  apiKeys?: Partial<Pick<ControlsStoreFieldValues["apiKeys"], "blockchair" | "blockfrost">>;
  blockchairApiUrl?: string;
  rpcUrls?: ControlsStoreFieldValues["rpcUrls"];
  utxoDataProviders?: ControlsStoreFieldValues["utxoDataProviders"];
};

export function endpointFieldFor(chain: Chain): EndpointField {
  return isBlockbookChain(chain) ? "utxoDataProviders" : "rpcUrls";
}

export function newEndpoint(chain: Chain): CustomEndpoint {
  return isBlockbookChain(chain)
    ? { chain, field: "utxoDataProviders", url: "" }
    : { chain, field: "rpcUrls", url: "" };
}

export function endpointKindLabel(field: EndpointField) {
  return field === "utxoDataProviders" ? "Blockbook" : "RPC";
}

export function endpointHint({ chain, field }: Pick<CustomEndpoint, "chain" | "field">) {
  if (field === "utxoDataProviders") return "Replaces Blockchair for this chain.";
  if (chain === Chain.Cardano) return "Receives your Blockfrost key. Defaults stay as fallback.";
  return "Tried first. Default RPCs stay as fallback.";
}

export function endpointError({ field, url }: Pick<CustomEndpoint, "field" | "url">) {
  if (field === "utxoDataProviders") return isInvalidUrl(url, validBlockbookUrl) ? "Needs a full http(s) URL." : "";
  return isInvalidUrl(url, validRpcUrl) ? "Needs a full http(s) or ws(s) URL." : "";
}

export function listCustomEndpoints({
  rpcUrls,
  utxoDataProviders,
}: Pick<ApiKeysRpcsValues, "rpcUrls" | "utxoDataProviders">): CustomEndpoint[] {
  const endpoints: CustomEndpoint[] = [];
  for (const [chain, url] of Object.entries(utxoDataProviders ?? {})) {
    if (isBlockbookChain(chain) && typeof url === "string") endpoints.push({ chain, field: "utxoDataProviders", url });
  }
  for (const [chain, url] of Object.entries(rpcUrls ?? {})) {
    if (isKnownChain(chain) && typeof url === "string") endpoints.push({ chain, field: "rpcUrls", url });
  }
  return endpoints;
}

export function withEndpointUrl<C extends Chain>(urls: Partial<Record<C, string>> | undefined, chain: C, url?: string) {
  const { [chain]: _removed, ...rest } = urls ?? {};
  return (url === undefined ? rest : { ...rest, [chain]: url }) as Partial<Record<C, string>>;
}

export function addableEndpointChains(endpoints: CustomEndpoint[]) {
  const added = new Set(endpoints.map(({ chain }) => chain));
  return ALL_CONTROLLABLE_CHAINS.filter((chain) => !added.has(chain));
}

export function countInvalidUrls(values: ApiKeysRpcsValues) {
  const invalidEndpoints = listCustomEndpoints(values).filter((endpoint) => endpointError(endpoint)).length;
  return invalidEndpoints + (isInvalidUrl(values.blockchairApiUrl, validBlockchairApiUrl) ? 1 : 0);
}

export function hasApiKeysRpcsChanges(applied: ApiKeysRpcsValues, current: ApiKeysRpcsValues) {
  const pick = ({ apiKeys, blockchairApiUrl, rpcUrls, utxoDataProviders }: ApiKeysRpcsValues) =>
    JSON.stringify([
      apiKeys?.blockchair ?? "",
      apiKeys?.blockfrost ?? "",
      blockchairApiUrl ?? "",
      sortedEntries(rpcUrls),
      sortedEntries(utxoDataProviders),
    ]);
  return pick(applied) !== pick(current);
}

function sortedEntries(urls: Partial<Record<string, string>> | undefined) {
  return Object.entries(urls ?? {}).sort(([a], [b]) => a.localeCompare(b));
}

// The Studio applies these settings only when it loads in Developer Mode.
export function isInactiveUntilReload(loadedInDevelopMode: boolean, values: ApiKeysRpcsValues) {
  if (loadedInDevelopMode) return false;
  const { apiKeys, blockchairApiUrl } = values;
  return (
    !!(apiKeys?.blockchair?.trim() || apiKeys?.blockfrost?.trim() || blockchairApiUrl?.trim()) ||
    listCustomEndpoints(values).some(({ url }) => url.trim())
  );
}
