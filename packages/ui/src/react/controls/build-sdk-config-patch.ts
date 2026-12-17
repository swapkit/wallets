import {
  blockbookProvidersFromUrls,
  normalizeRpcUrls,
  STUDIO_API_KEYS,
  validBlockchairApiUrl,
  withoutCustomSdkConfig,
} from "../lib/widget-sdk-config";
import type { ControlsStoreFieldValues, WidgetSdkConfig } from "../types";

type FormApiKeys = ControlsStoreFieldValues["apiKeys"];
type FormIntegrations = ControlsStoreFieldValues["integrations"];

function addApiKeys(patch: WidgetSdkConfig, apiKeys: Partial<FormApiKeys> | undefined) {
  const sdkApiKeys: NonNullable<WidgetSdkConfig["apiKeys"]> = {};
  for (const key of STUDIO_API_KEYS) {
    const value = apiKeys?.[key];
    if (value) sdkApiKeys[key] = value;
  }
  if (Object.keys(sdkApiKeys).length > 0) patch.apiKeys = sdkApiKeys;
}

function addEndpoints(
  patch: WidgetSdkConfig,
  {
    blockchairApiUrl,
    rpcUrls,
    utxoDataProviders,
  }: Partial<Pick<ControlsStoreFieldValues, "blockchairApiUrl" | "rpcUrls" | "utxoDataProviders">>,
) {
  const url = validBlockchairApiUrl(blockchairApiUrl);
  if (url) patch.blockchairApiUrl = url;
  const rpcs = normalizeRpcUrls(rpcUrls);
  if (Object.keys(rpcs).length > 0) patch.rpcUrls = rpcs;
  const providers = blockbookProvidersFromUrls(utxoDataProviders);
  if (Object.keys(providers).length > 0) patch.utxoDataProviders = providers;
}

/**
 * Convert the form's flat-string wallet config into a partial `SKConfig.set` payload.
 *
 * Rules:
 * - `apiKeys`: each key contributes independently — empty strings are dropped, anything
 *   non-empty is forwarded verbatim. SKConfig deep-merges per-key, so this is safe.
 * - `integrations`: the SDK store does a *shallow* spread on the integration sub-object
 *   (`integrations.coinbase = {...prev, ...next}`), so we must forward a complete block
 *   per integration or the partial merge would corrupt the existing entry. Each block
 *   is only emitted when its hard-required fields are present.
 *
 * Empty input maps to `{}` — the caller can `if (Object.keys(patch).length === 0)` skip.
 */
export function buildSdkConfigPatch({
  apiKeys,
  blockchairApiUrl,
  integrations,
  rpcUrls,
  utxoDataProviders,
}: {
  // Optional + every leaf is read with optional chaining: callers passing a
  // partially-hydrated form (e.g. legacy localStorage shapes) get an empty
  // patch instead of a runtime crash. The form-hook hydration step still
  // merges defaults so this is belt-and-suspenders, not the primary defence.
  apiKeys?: Partial<FormApiKeys>;
  integrations?: Partial<FormIntegrations>;
  blockchairApiUrl?: string;
  rpcUrls?: ControlsStoreFieldValues["rpcUrls"];
  utxoDataProviders?: ControlsStoreFieldValues["utxoDataProviders"];
}): WidgetSdkConfig {
  const patch: WidgetSdkConfig = {};

  addApiKeys(patch, apiKeys);
  addEndpoints(patch, { blockchairApiUrl, rpcUrls, utxoDataProviders });

  const sdkIntegrations: NonNullable<WidgetSdkConfig["integrations"]> = {};

  const cb = integrations?.coinbase;
  if (cb?.appName) {
    sdkIntegrations.coinbase = { appName: cb.appName, ...(cb.appLogoUrl && { appLogoUrl: cb.appLogoUrl }) };
  }

  const tz = integrations?.trezor;
  // Trezor falls back to SwapKit defaults for any manifest field left empty
  if (tz?.appName || tz?.appIcon || tz?.appUrl || tz?.email) {
    sdkIntegrations.trezor = {
      appUrl: tz.appUrl ?? "",
      email: tz.email ?? "",
      ...(tz.appName && { appName: tz.appName }),
      ...(tz.appIcon && { appIcon: tz.appIcon }),
    };
  }

  const kk = integrations?.keepKey;
  if (kk?.url && kk.basePath) {
    sdkIntegrations.keepKey = { basePath: kk.basePath, imageUrl: kk.imageUrl ?? "", name: kk.name ?? "", url: kk.url };
  }

  const rdx = integrations?.radix;
  if (rdx?.dAppDefinitionAddress && rdx.applicationName && rdx.applicationVersion) {
    const parsedNetworkId = Number.parseInt(rdx.networkId ?? "1", 10);
    sdkIntegrations.radix = {
      applicationName: rdx.applicationName,
      applicationVersion: rdx.applicationVersion,
      dAppDefinitionAddress: rdx.dAppDefinitionAddress,
      network: {
        dashboardBase: rdx.dashboardBase || "https://dashboard.radixdlt.com",
        networkId: Number.isFinite(parsedNetworkId) ? parsedNetworkId : 1,
        networkName: rdx.networkName || "mainnet",
      },
    };
  }

  const manifestUrl = integrations?.tonConnect?.manifestUrl;
  if (manifestUrl) sdkIntegrations.tonConnect = { manifestUrl };

  const lwp = integrations?.ledgerWalletProvider;
  if (lwp?.apiKey || lwp?.dAppIdentifier) {
    sdkIntegrations.ledgerWalletProvider = {
      ...(lwp.apiKey && { apiKey: lwp.apiKey }),
      ...(lwp.dAppIdentifier && { dAppIdentifier: lwp.dAppIdentifier }),
    };
  }

  if (Object.keys(sdkIntegrations).length > 0) patch.integrations = sdkIntegrations;

  return patch;
}

export function buildRuntimeSdkConfigPatch(form: Parameters<typeof buildSdkConfigPatch>[0]): WidgetSdkConfig {
  const patch = buildSdkConfigPatch(form);
  const lwp = form.integrations?.ledgerWalletProvider;
  if (!lwp) return patch;

  patch.integrations = {
    ...patch.integrations,
    ledgerWalletProvider: { apiKey: lwp.apiKey ?? "", dAppIdentifier: lwp.dAppIdentifier ?? "" },
  };

  return patch;
}

export function buildSnippetSdkConfigPatch({
  developMode,
  ...form
}: Parameters<typeof buildSdkConfigPatch>[0] & { developMode: boolean }): WidgetSdkConfig {
  const patch = buildSdkConfigPatch(form);
  return developMode ? patch : withoutCustomSdkConfig(patch);
}
