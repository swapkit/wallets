import { AllChains, Chain, getChainConfig, SKConfig, type SKConfigState } from "@swapkit/helpers";
import type { BlockbookUtxoProviderParams } from "@swapkit/toolboxes/utxo";
import type { BlockbookProviderConfig, WidgetRpcUrls, WidgetSdkConfig, WidgetUtxoDataProviders } from "../types";

export const STUDIO_API_KEYS = [
  "blockchair",
  "blockfrost",
  "keepKey",
  "passkeys",
  "walletConnectProjectId",
  "xaman",
] as const satisfies ReadonlyArray<keyof NonNullable<SKConfigState["apiKeys"]>>;

export const BLOCKBOOK_CHAINS = [
  Chain.Bitcoin,
  Chain.BitcoinCash,
  Chain.Litecoin,
  Chain.Dogecoin,
  Chain.Dash,
  Chain.Zcash,
] as const satisfies ReadonlyArray<BlockbookUtxoProviderParams["chain"]>;

export type BlockbookChain = (typeof BLOCKBOOK_CHAINS)[number];

const KNOWN_CHAINS = new Set<string>(AllChains);
const BLOCKBOOK_CHAIN_SET = new Set<string>(BLOCKBOOK_CHAINS);

export function isBlockbookChain(chain: string): chain is BlockbookChain {
  return BLOCKBOOK_CHAIN_SET.has(chain);
}

export function isKnownChain(chain: string): chain is Chain {
  return KNOWN_CHAINS.has(chain);
}

function validUrl(value: unknown, protocols: string[]) {
  const url = typeof value === "string" ? value.trim() : "";
  try {
    return protocols.includes(new URL(url).protocol) ? url : "";
  } catch {
    return "";
  }
}

export function validRpcUrl(value: unknown) {
  return validUrl(value, ["http:", "https:", "ws:", "wss:"]);
}

export function validBlockchairApiUrl(value: unknown) {
  return validUrl(value, ["http:", "https:"]);
}

export function validBlockbookUrl(value: unknown) {
  return validUrl(value, ["http:", "https:"]);
}

export function isInvalidUrl(value: string | undefined, validate: (value: string) => string) {
  return !!value?.trim() && !validate(value);
}

export function normalizeRpcUrls(rpcUrls: WidgetRpcUrls | undefined) {
  const result: Partial<Record<Chain, string[]>> = {};
  for (const [chain, value] of Object.entries(rpcUrls ?? {})) {
    if (!isKnownChain(chain)) continue;
    const urls = (Array.isArray(value) ? value : [value]).map(validRpcUrl).filter(Boolean);
    if (urls.length) result[chain] = [...new Set(urls)];
  }
  return result;
}

function toBlockbookProviders(entries: [string, unknown][]) {
  const result: Partial<Record<BlockbookChain, BlockbookProviderConfig>> = {};
  for (const [chain, value] of entries) {
    const url = validBlockbookUrl(value);
    if (isBlockbookChain(chain) && url) result[chain] = { type: "blockbook", url };
  }
  return result;
}

export function blockbookProvidersFromUrls(urls: Partial<Record<string, string>> | undefined) {
  return toBlockbookProviders(Object.entries(urls ?? {}));
}

export function normalizeUtxoDataProviders(providers: WidgetUtxoDataProviders | undefined) {
  return toBlockbookProviders(
    Object.entries(providers ?? {}).map(([chain, provider]) => [
      chain,
      provider?.type === "blockbook" ? provider.url : undefined,
    ]),
  );
}

// `loadSwapKit` replaces a client when a function in the config changes, so a repeated config must hand it the same
// provider for the same chain and URL, or a remounted widget would drop the wallet its client holds.
const blockbookProviders = new Map<string, NonNullable<SKConfigState["utxoDataProviders"]>[BlockbookChain]>();

export async function customUtxoDataProviders(config: WidgetSdkConfig | undefined, enabled: boolean | undefined) {
  if (!enabled || !config) return undefined;
  const entries = Object.entries(normalizeUtxoDataProviders(config.utxoDataProviders)) as [
    BlockbookChain,
    BlockbookProviderConfig,
  ][];
  if (!entries.length) return undefined;

  const { createBlockbookUtxoProvider } = await import("@swapkit/toolboxes/utxo");
  const providers: NonNullable<SKConfigState["utxoDataProviders"]> = {};
  for (const [chain, { url }] of entries) {
    const id = `${chain} ${url}`;
    const provider = blockbookProviders.get(id) ?? createBlockbookUtxoProvider({ baseUrl: url, chain });
    blockbookProviders.set(id, provider);
    providers[chain] = provider;
  }
  return providers;
}

export function withoutCustomSdkConfig({
  apiKeys,
  blockchairApiUrl: _url,
  rpcUrls: _rpcUrls,
  utxoDataProviders: _utxoDataProviders,
  ...rest
}: WidgetSdkConfig) {
  const { blockchair: _blockchair, blockfrost: _blockfrost, ...walletKeys } = apiKeys ?? {};
  return Object.keys(walletKeys).length ? { ...rest, apiKeys: walletKeys } : rest;
}

export function customSdkConfigPatch(config: WidgetSdkConfig | undefined, enabled: boolean | undefined) {
  if (!enabled || !config) return undefined;

  const patch: SKConfigState = {};
  const blockchair = config.apiKeys?.blockchair?.trim();
  const blockfrost = config.apiKeys?.blockfrost?.trim();
  if (blockchair || blockfrost) {
    patch.apiKeys = { ...(blockchair && { blockchair }), ...(blockfrost && { blockfrost }) };
  }
  const blockchairApiUrl = validBlockchairApiUrl(config.blockchairApiUrl);
  if (blockchairApiUrl) patch.blockchairApiUrl = blockchairApiUrl;

  const custom = normalizeRpcUrls(config.rpcUrls);
  const rpcUrls: Partial<Record<Chain, string[]>> = {};
  for (const chain of AllChains) {
    const urls = custom[chain];
    if (urls) rpcUrls[chain] = [...new Set([...urls, ...getChainConfig(chain).rpcUrls])];
  }
  if (Object.keys(rpcUrls).length) patch.rpcUrls = rpcUrls;

  return Object.keys(patch).length ? patch : undefined;
}

// Custom infrastructure (keys, hosts, RPCs, Blockbook) is only applied when `withCustomInfra` is set, at load time.
export function applyWidgetSdkConfig(config: WidgetSdkConfig | undefined, withCustomInfra = false) {
  if (!config) return;
  SKConfig.set(withoutCustomSdkConfig(config));
  const custom = customSdkConfigPatch(config, withCustomInfra);
  if (custom) SKConfig.set(custom);
  customUtxoDataProviders(config, withCustomInfra)
    .then((utxoDataProviders) => utxoDataProviders && SKConfig.set({ utxoDataProviders }))
    .catch((error) => console.warn("[SwapKit] Failed to load the UTXO data providers:", error));
}
