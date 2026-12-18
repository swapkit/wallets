"use client";

import { Chain, type LocalModeConfig, SKConfig, WalletOption } from "@swapkit/helpers";
import { useEffect, useMemo, useRef, useState } from "react";
import { createFormControl, useForm } from "react-hook-form";
import type { SwapKitThemeTokens } from "../components/config";
import { getThemeTokenCssVariables } from "../components/config";
import { ALL_CONTROLLABLE_WALLETS } from "../components/ui/wallet-selection-field";
import { normalizeApiUrl } from "../hooks/use-widget-sk-config";
import { isDevHost, isDevToolingEnabled } from "../lib/node-env";
import {
  detectMissingWalletConfig,
  getDisallowedWallets,
  type MissingConfigSummary,
} from "../lib/wallet-config-requirements";
import { DEFAULT_WIDGET_MODES } from "../lib/widget-modes";
import { applyWidgetSdkConfig, isBlockbookChain, isKnownChain } from "../lib/widget-sdk-config";
import type { ControlsStoreFieldValues } from "../types";
import { buildRuntimeSdkConfigPatch, buildSdkConfigPatch } from "./build-sdk-config-patch";

declare const __SWAPKIT_IS_DEV__: boolean | undefined;

const defaultApiUrl = SKConfig.getState().envs.apiUrl;
const defaultDevApiUrl = SKConfig.getState().envs.devApiUrl;
// Hardcoded fallback so the form's local-mode object is ALWAYS fully shaped,
// even if SKConfig.getState().localMode is undefined — e.g. an older bundled
// @swapkit/helpers, a stale bundler dep cache, or localStorage written before
// the field existed. Without this, the form default is undefined and the very
// first render crashes reading `localMode.enabled`.
const FALLBACK_LOCAL_MODE: LocalModeConfig = {
  enabled: false,
  quoteUrl: "http://localhost:3000",
  swapUrl: "http://localhost:3001",
};
// Seed from the SDK defaults when present, otherwise the hardcoded fallback.
const defaultLocalMode: LocalModeConfig = SKConfig.getState().localMode ?? FALLBACK_LOCAL_MODE;

function applyRuntimeSkConfig({
  apiBaseUrl,
  apiKey,
  apiKeys,
  developMode,
  devApiUrl,
  integrations,
  localMode,
  useApiKeyAuth,
  useV3SwapFlow,
  widgetId,
  widgetKey,
}: Pick<
  ControlsStoreFieldValues,
  | "apiBaseUrl"
  | "apiKey"
  | "apiKeys"
  | "developMode"
  | "devApiUrl"
  | "integrations"
  | "localMode"
  | "useApiKeyAuth"
  | "useV3SwapFlow"
  | "widgetId"
  | "widgetKey"
>) {
  SKConfig.set({ v3SwapFlow: { enabled: useV3SwapFlow } });
  SKConfig.setEnv("apiUrl", normalizeApiUrl(apiBaseUrl) ?? defaultApiUrl);
  SKConfig.setEnv("isDev", developMode);
  SKConfig.setEnv("devApiUrl", normalizeApiUrl(devApiUrl) ?? defaultDevApiUrl);
  SKConfig.set({ localMode });

  if (useApiKeyAuth) {
    SKConfig.set({ apiKeys: { swapKit: apiKey } });
    SKConfig.setWidgetId("");
    SKConfig.setWidgetKey("");
  } else {
    SKConfig.set({ apiKeys: { swapKit: "" } });
    SKConfig.setWidgetId(widgetId);
    SKConfig.setWidgetKey(widgetKey);
  }

  applyWidgetSdkConfig(buildRuntimeSdkConfigPatch({ apiKeys, integrations }));
}

const defaultValues: ControlsStoreFieldValues = {
  allowDerivationSelection: false,
  apiBaseUrl: defaultApiUrl,
  apiKey: "",

  apiKeys: { blockchair: "", blockfrost: "", keepKey: "", passkeys: "", walletConnectProjectId: "", xaman: "" },
  blockchairApiUrl: "",
  borderRadius: "0.5rem",
  colorAccent: "140 87% 79%", // --sk-ui-accent (brand/accent color)
  colorBgActive: "0 0% 100% / 0.12", // --sk-bg-active (pressed/active)
  colorBgHover: "0 0% 100% / 0.08", // --sk-bg-hover (subtle)
  colorBgOverlay: "0 0% 0% / 0.8", // --sk-bg-overlay (modal overlay)
  colorBorder: "0 0% 100% / 0.12", // --sk-ui-border
  colorError: "0 91% 74%", // --sk-ui-error-foreground
  colorInfo: "213 94% 68%", // --sk-ui-info-foreground
  colorMutedText: "0 0% 100% / 0.64", // --sk-ui-muted-foreground (subtle text)

  colorPrimary: "140 6% 8%", // --sk-bg (primary background)
  colorPrimaryButton: "0 0% 100% / 0.92", // --sk-ui-primary-button (primary button background)
  colorPrimaryButtonText: "140 6% 8%", // --sk-ui-primary-button-text (text on primary buttons)
  colorSecondary: "120 3% 13%", // --sk-bg-surface (secondary background)
  colorSuccess: "142 71% 45%", // --sk-ui-success-foreground
  colorText: "0 0% 100% / 0.92", // --sk-ui-primary-foreground (main text)
  colorWarning: "48 96% 53%", // --sk-ui-warning-foreground
  devApiUrl: "",

  developMode: typeof __SWAPKIT_IS_DEV__ !== "undefined" ? __SWAPKIT_IS_DEV__ : isDevHost(),

  enabledChains: "all" as const,
  enabledWalletOptions: "all" as const,
  fontFamily:
    'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"',

  inputAsset: "",
  integrations: {
    coinbase: { appLogoUrl: "", appName: "" },
    keepKey: {
      // All fields default to empty so buildSdkConfigPatch only emits a
      // KeepKey integration block when the user explicitly opts in. The
      // localhost bridge URLs live as placeholders on the inputs.
      basePath: "",
      imageUrl: "",
      name: "",
      url: "",
    },
    ledgerWalletProvider: { apiKey: "", dAppIdentifier: "" },
    radix: {
      applicationName: "",
      applicationVersion: "",
      dAppDefinitionAddress: "",
      dashboardBase: "https://dashboard.radixdlt.com",
      networkId: "1",
      networkName: "mainnet",
    },
    tonConnect: { manifestUrl: "" },
    trezor: { appUrl: "", email: "" },
  },
  localMode: defaultLocalMode,
  logoUrl: "",
  modes: [...DEFAULT_WIDGET_MODES],
  outputAsset: "",
  // "{}" rather than "": the editor opens as a valid empty object, and the
  // parse-at-point-of-use treats an empty object as "send nothing".
  quoteParams: "{}",
  requestParamsEnabled: false,
  rpcUrls: {},
  showLogo: true,
  swapParams: "{}",
  useApiKeyAuth: false,

  useV3SwapFlow: true,
  utxoDataProviders: {},
  widgetId: "",
  widgetKey: "",
};

// Persisted selections can be hand-edited or stale: keep known ids, fall back to "all" for anything else.
function sanitizeSelection<T extends string>(value: unknown, knownValues: readonly T[]): T[] | "all" {
  if (!Array.isArray(value)) return "all";
  const known = new Set<string>(knownValues);
  return value.filter((item): item is T => known.has(item));
}

function sanitizeChainUrls<C extends string>(value: unknown, isChain: (chain: string) => chain is C) {
  const urls: Partial<Record<C, string>> = {};
  if (!value || typeof value !== "object") return urls;
  for (const [chain, url] of Object.entries(value)) {
    if (isChain(chain) && typeof url === "string") urls[chain] = url;
  }
  return urls;
}

// Where developer settings are hidden, overrides saved earlier must not keep applying
function withoutDeveloperOverrides(values: Record<string, unknown>, devTooling: boolean | undefined) {
  if (isDevToolingEnabled(devTooling)) return values;
  const {
    apiBaseUrl: _apiBaseUrl,
    devApiUrl: _devApiUrl,
    developMode: _developMode,
    localMode: _localMode,
    ...rest
  } = values;
  return rest;
}

export function applyPersistedStartupConfig(devTooling: boolean | undefined) {
  if (typeof window === "undefined") return;

  // Dev studios and PR previews start on the dev API before anything is saved
  if (defaultValues.developMode) SKConfig.setEnv("isDev", true);

  try {
    const raw = localStorage.getItem("formValues");
    if (!raw) return;

    const parsed: Record<string, any> = withoutDeveloperOverrides(JSON.parse(raw), devTooling);

    if (parsed.useApiKeyAuth && parsed.apiKey) {
      SKConfig.set({ apiKeys: { swapKit: parsed.apiKey } });
      SKConfig.setWidgetId("");
      SKConfig.setWidgetKey("");
    } else if (parsed.widgetId && parsed.widgetKey) {
      SKConfig.set({ apiKeys: { swapKit: "" } });
      SKConfig.setWidgetId(parsed.widgetId);
      SKConfig.setWidgetKey(parsed.widgetKey);
    }

    if (parsed.developMode != null) {
      SKConfig.setEnv("isDev", parsed.developMode);
    }
    if (parsed.apiBaseUrl) {
      SKConfig.setEnv("apiUrl", normalizeApiUrl(parsed.apiBaseUrl) ?? defaultApiUrl);
    }
    if (parsed.devApiUrl) {
      SKConfig.setEnv("devApiUrl", normalizeApiUrl(parsed.devApiUrl) ?? defaultDevApiUrl);
    }
    if (parsed.localMode) {
      SKConfig.set({ localMode: { ...defaultLocalMode, ...parsed.localMode } });
    }

    // Apply persisted SDK-level wallet config so the very first connect attempt
    // (no React render needed) sees credentials from the previous session.
    if (
      parsed.apiKeys ||
      parsed.integrations ||
      parsed.blockchairApiUrl ||
      parsed.rpcUrls ||
      parsed.utxoDataProviders
    ) {
      const patch = buildSdkConfigPatch({
        apiKeys: { ...defaultValues.apiKeys, ...parsed.apiKeys },
        blockchairApiUrl: typeof parsed.blockchairApiUrl === "string" ? parsed.blockchairApiUrl : "",
        integrations: {
          coinbase: { appLogoUrl: "", appName: "", ...parsed.integrations?.coinbase },
          keepKey: { basePath: "", imageUrl: "", name: "", url: "", ...parsed.integrations?.keepKey },
          ledgerWalletProvider: { apiKey: "", dAppIdentifier: "", ...parsed.integrations?.ledgerWalletProvider },
          radix: {
            applicationName: "",
            applicationVersion: "",
            dAppDefinitionAddress: "",
            dashboardBase: "https://dashboard.radixdlt.com",
            networkId: "1",
            networkName: "mainnet",
            ...parsed.integrations?.radix,
          },
          tonConnect: { manifestUrl: "", ...parsed.integrations?.tonConnect },
          trezor: { appUrl: "", email: "", ...parsed.integrations?.trezor },
        },
        rpcUrls: sanitizeChainUrls(parsed.rpcUrls, isKnownChain),
        utxoDataProviders: sanitizeChainUrls(parsed.utxoDataProviders, isBlockbookChain),
      });
      const developMode = typeof parsed.developMode === "boolean" ? parsed.developMode : defaultValues.developMode;
      applyWidgetSdkConfig(patch, developMode);
    }
  } catch {
    // Invalid localStorage data — ignore, the useEffect will handle cleanup
  }
}

let startupConfigApplied = false;

// Runs on the first hook call: before the widget renders, so its first API requests carry
// the right auth, and late enough to know the host app's `devTooling` choice.
function applyStartupConfigOnce(devTooling: boolean | undefined) {
  if (startupConfigApplied) return;
  startupConfigApplied = true;
  applyPersistedStartupConfig(devTooling);
}

const formControlInstance = createFormControl<ControlsStoreFieldValues>({ defaultValues, mode: "onChange" });

// Values loaded at startup, which are the ones the widget is running with until the next reload.
let appliedFormValues: ControlsStoreFieldValues = defaultValues;

export function getAppliedFormValues() {
  return appliedFormValues;
}

export function saveFormValuesAndReload() {
  localStorage.setItem("formValues", JSON.stringify(formControlInstance.getValues()));
  window.location.reload();
}

type ControlsFormOptions = {
  /** Keep saved developer settings. Defaults to SwapKit's own dev/stage studio hosts. */
  devTooling?: boolean;
};

export const useSwapKitWidgetControlsForm = ({ devTooling }: ControlsFormOptions = {}) => {
  applyStartupConfigOnce(devTooling);
  const [isHydrated, setIsHydrated] = useState(false);
  const appliedRuntimeConfig = useRef<string>("");
  const previousValues = useRef<string>("");
  const form = useForm({ formControl: formControlInstance });

  const [
    apiBaseUrl,
    widgetId,
    widgetKey,
    useV3SwapFlow,
    enabledChains,
    enabledWalletOptions,
    inputAsset,
    logoUrl,
    showLogo,
    outputAsset,
    useApiKeyAuth,
    apiKey,
    developMode,
    devApiUrl,
    watchedLocalMode,
    colorPrimary,
    colorSecondary,
    colorPrimaryButton,
    colorPrimaryButtonText,
    colorAccent,
    colorBgHover,
    colorBgActive,
    colorBgOverlay,
    colorBorder,
    colorText,
    colorMutedText,
    colorSuccess,
    colorWarning,
    colorError,
    colorInfo,
    borderRadius,
    fontFamily,
    apiKeys,
    integrations,
    quoteParams,
    swapParams,
    requestParamsEnabled,
    allowDerivationSelection,
    watchedModes,
    blockchairApiUrl,
    watchedRpcUrls,
    watchedUtxoDataProviders,
  ] = form.watch([
    "apiBaseUrl",
    "widgetId",
    "widgetKey",
    "useV3SwapFlow",
    "enabledChains",
    "enabledWalletOptions",
    "inputAsset",
    "logoUrl",
    "showLogo",
    "outputAsset",
    "useApiKeyAuth",
    "apiKey",
    "developMode",
    "devApiUrl",
    "localMode",
    "colorPrimary",
    "colorSecondary",
    "colorPrimaryButton",
    "colorPrimaryButtonText",
    "colorAccent",
    "colorBgHover",
    "colorBgActive",
    "colorBgOverlay",
    "colorBorder",
    "colorText",
    "colorMutedText",
    "colorSuccess",
    "colorWarning",
    "colorError",
    "colorInfo",
    "borderRadius",
    "fontFamily",
    "apiKeys",
    "integrations",
    "quoteParams",
    "swapParams",
    "requestParamsEnabled",
    "allowDerivationSelection",
    "modes",
    "blockchairApiUrl",
    "rpcUrls",
    "utxoDataProviders",
  ]);

  // Never let local mode be undefined downstream: watch can return undefined for
  // a field absent from older persisted state, and consumers read localMode.enabled.
  const localMode = watchedLocalMode ?? defaultLocalMode;
  const modes = watchedModes ?? defaultValues.modes;
  const rpcUrls = watchedRpcUrls ?? defaultValues.rpcUrls;
  const utxoDataProviders = watchedUtxoDataProviders ?? defaultValues.utxoDataProviders;

  const stringifiedValues = JSON.stringify({
    allowDerivationSelection,
    apiBaseUrl,
    apiKey,
    apiKeys,
    blockchairApiUrl,
    borderRadius,
    colorAccent,
    colorBgActive,
    colorBgHover,
    colorBgOverlay,
    colorBorder,
    colorError,
    colorInfo,
    colorMutedText,
    colorPrimary,
    colorPrimaryButton,
    colorPrimaryButtonText,
    colorSecondary,
    colorSuccess,
    colorText,
    colorWarning,
    devApiUrl,
    developMode,
    enabledChains,
    enabledWalletOptions,
    fontFamily,
    inputAsset,
    integrations,
    localMode,
    logoUrl,
    modes,
    outputAsset,
    quoteParams,
    requestParamsEnabled,
    rpcUrls,
    showLogo,
    swapParams,
    useApiKeyAuth,
    useV3SwapFlow,
    utxoDataProviders,
    widgetId,
    widgetKey,
  });

  useEffect(() => {
    const persistedValues = localStorage.getItem("formValues");

    if (!persistedValues) {
      setIsHydrated(true);
      return;
    }

    try {
      const parsed: Record<string, any> = withoutDeveloperOverrides(JSON.parse(persistedValues), devTooling);
      // Deep-merge persisted values with defaults so the form's nested
      // objects (apiKeys, integrations.*) are always fully populated, even
      // for users with localStorage from before those keys existed.
      // Without this, form.reset leaves them `undefined` and downstream
      // helpers (buildSdkConfigPatch, the wallet-config UI) crash.
      form.reset(
        {
          ...defaultValues,
          ...parsed,
          apiKeys: { ...defaultValues.apiKeys, ...parsed.apiKeys },
          enabledChains: sanitizeSelection(parsed.enabledChains, Object.values(Chain)),
          enabledWalletOptions: sanitizeSelection(parsed.enabledWalletOptions, Object.values(WalletOption)),
          integrations: {
            ...defaultValues.integrations,
            ...parsed.integrations,
            coinbase: { ...defaultValues.integrations.coinbase, ...parsed.integrations?.coinbase },
            keepKey: { ...defaultValues.integrations.keepKey, ...parsed.integrations?.keepKey },
            ledgerWalletProvider: {
              ...defaultValues.integrations.ledgerWalletProvider,
              ...parsed.integrations?.ledgerWalletProvider,
            },
            radix: { ...defaultValues.integrations.radix, ...parsed.integrations?.radix },
            tonConnect: { ...defaultValues.integrations.tonConnect, ...parsed.integrations?.tonConnect },
            trezor: { ...defaultValues.integrations.trezor, ...parsed.integrations?.trezor },
          },
          localMode: { ...defaultValues.localMode, ...parsed.localMode },
          modes: Array.isArray(parsed.modes) ? parsed.modes : defaultValues.modes,
          rpcUrls: sanitizeChainUrls(parsed.rpcUrls, isKnownChain),
          utxoDataProviders: sanitizeChainUrls(parsed.utxoDataProviders, isBlockbookChain),
        },
        { keepDefaultValues: true },
      );
      appliedFormValues = structuredClone(form.getValues());
    } catch {
      localStorage.removeItem("formValues");
    }

    setIsHydrated(true);
  }, [form, devTooling]);

  useEffect(() => {
    if (!form.formState.isReady) return;
    if (previousValues.current === stringifiedValues) return;

    localStorage.setItem("formValues", stringifiedValues);

    window.dispatchEvent(new CustomEvent("swapkit-settings-changed"));

    previousValues.current = stringifiedValues;
  }, [stringifiedValues, form.formState.isReady]);

  useEffect(() => {
    const colorMappings: [string | undefined, string[]][] = [
      [colorPrimary, ["--sk-bg", "--sk-ui-background", "--sk-ui-sidebar-background", "--sk-ui-sidebar-primary"]],
      [colorSecondary, ["--sk-bg-surface", "--sk-ui-card", "--sk-ui-secondary", "--sk-ui-muted"]],
      [colorPrimaryButton, ["--sk-ui-primary-button"]],
      [colorPrimaryButtonText, ["--sk-ui-primary-button-text", "--sk-ui-primary-button-foreground"]],
      [colorAccent, ["--sk-ui-accent"]],
      [colorBgHover, ["--sk-bg-hover"]],
      [colorBgActive, ["--sk-bg-active"]],
      [colorBgOverlay, ["--sk-bg-overlay"]],
      [colorBorder, ["--sk-ui-border"]],
      [borderRadius, ["--sk-ui-radius"]],
      [fontFamily, ["--sk-ui-font-family"]],
      [
        colorText,
        ["--sk-ui-primary-foreground", "--sk-ui-foreground", "--sk-ui-secondary-foreground", "--sk-ui-card-foreground"],
      ],
      [colorMutedText, ["--sk-ui-muted-foreground"]],
    ];
    const statusVariables = getThemeTokenCssVariables({
      error: colorError,
      info: colorInfo,
      success: colorSuccess,
      warning: colorWarning,
    });

    const applyColorVariables = (element: HTMLElement) => {
      for (const [color, vars] of colorMappings) {
        if (!color) continue;
        for (const v of vars) element.style.setProperty(v, color);
      }
      for (const [name, value] of Object.entries(statusVariables)) element.style.setProperty(name, value);
    };

    const applyToAllElements = () => {
      const allPreflightElements = document.querySelectorAll(".swapkit-ui-preflight:not(.swapkit-controls-sidebar)");
      for (const element of allPreflightElements) {
        if (element instanceof HTMLElement) {
          applyColorVariables(element);
        }
      }
    };

    applyToAllElements();

    // Ensure entire page background matches theme in standalone mode
    if (colorPrimary) {
      document.documentElement.style.setProperty("background", `hsl(${colorPrimary})`);
      document.body.style.setProperty("background", `hsl(${colorPrimary})`);
    }

    // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: performance optimization
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type !== "childList") continue;

        for (const node of mutation.addedNodes) {
          if (!(node instanceof HTMLElement)) continue;

          const isPreflightElement =
            node.classList.contains("swapkit-ui-preflight") && !node.classList.contains("swapkit-controls-sidebar");

          if (isPreflightElement) {
            applyColorVariables(node);
            continue;
          }

          if (node.querySelector(".swapkit-ui-preflight:not(.swapkit-controls-sidebar)")) {
            applyToAllElements();
            break;
          }
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [
    colorPrimary,
    colorSecondary,
    colorPrimaryButton,
    colorPrimaryButtonText,
    colorAccent,
    colorBgHover,
    colorBgActive,
    colorBgOverlay,
    colorBorder,
    colorText,
    colorMutedText,
    colorSuccess,
    colorWarning,
    colorError,
    colorInfo,
    borderRadius,
    fontFamily,
  ]);

  useEffect(() => {
    if (!isHydrated) return;
    SKConfig.set({ v3SwapFlow: { enabled: useV3SwapFlow } });
  }, [isHydrated, useV3SwapFlow]);

  useEffect(() => {
    if (!isHydrated) return;
    SKConfig.setEnv("apiUrl", normalizeApiUrl(apiBaseUrl) ?? defaultApiUrl);
    SKConfig.setEnv("isDev", developMode);
    SKConfig.setEnv("devApiUrl", normalizeApiUrl(devApiUrl) ?? defaultDevApiUrl);
    SKConfig.set({ localMode });
  }, [isHydrated, apiBaseUrl, developMode, devApiUrl, localMode]);

  useEffect(() => {
    if (!isHydrated) return;
    if (useApiKeyAuth) {
      SKConfig.set({ apiKeys: { swapKit: apiKey } });
      SKConfig.setWidgetId("");
      SKConfig.setWidgetKey("");
    } else {
      SKConfig.set({ apiKeys: { swapKit: "" } });
      SKConfig.setWidgetId(widgetId);
      SKConfig.setWidgetKey(widgetKey);
    }
  }, [isHydrated, useApiKeyAuth, apiKey, widgetId, widgetKey]);

  const colors = useMemo((): SwapKitThemeTokens | undefined => {
    const themeTokenConfig: Array<[string | undefined, string, keyof SwapKitThemeTokens]> = [
      [colorPrimary, "140 6% 8%", "background"],
      [colorSecondary, "120 3% 13%", "surface"],
      [colorPrimaryButton, "0 0% 100% / 0.92", "primaryButton"],
      [colorPrimaryButtonText, "140 6% 8%", "primaryButtonText"],
      [colorAccent, "140 87% 79%", "accent"],
      [colorBgHover, "0 0% 100% / 0.08", "hover"],
      [colorBgActive, "0 0% 100% / 0.12", "active"],
      [colorBgOverlay, "0 0% 0% / 0.8", "overlay"],
      [colorBorder, "0 0% 100% / 0.12", "border"],
      [colorText, "0 0% 100% / 0.92", "text"],
      [colorMutedText, "0 0% 100% / 0.64", "mutedText"],
      [colorSuccess, "142 71% 45%", "success"],
      [colorWarning, "48 96% 53%", "warning"],
      [colorError, "0 91% 74%", "error"],
      [colorInfo, "213 94% 68%", "info"],
      [borderRadius, "0.5rem", "radius"],
      [
        fontFamily,
        'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"',
        "fontFamily",
      ],
    ];

    const themeTokens = themeTokenConfig.reduce<SwapKitThemeTokens>((acc, [value, defaultValue, key]) => {
      if (value && value !== defaultValue) acc[key] = value;
      return acc;
    }, {});

    return Object.keys(themeTokens).length > 0 ? themeTokens : undefined;
  }, [
    colorPrimary,
    colorSecondary,
    colorPrimaryButton,
    colorPrimaryButtonText,
    colorAccent,
    colorBgHover,
    colorBgActive,
    colorBgOverlay,
    colorBorder,
    colorText,
    colorMutedText,
    colorSuccess,
    colorWarning,
    colorError,
    colorInfo,
    borderRadius,
    fontFamily,
  ]);

  // --- Effective wallets (auto-disable when required config is missing) ---
  // The studio is editing a draft config, so derive disabled wallets from the
  // watched form values instead of SKConfig. SKConfig can lag behind when a
  // field is cleared because its setter is a partial merge.
  // react-hook-form mutates nested values in place, so key on content rather than object identity.
  const configValuesKey = JSON.stringify({ apiKeys, integrations });
  const configValues = useMemo(
    () => JSON.parse(configValuesKey) as Pick<ControlsStoreFieldValues, "apiKeys" | "integrations">,
    [configValuesKey],
  );
  const disallowedWallets = useMemo(() => getDisallowedWallets(configValues), [configValues]);
  const missingConfigSummaries = useMemo<MissingConfigSummary[]>(
    () => detectMissingWalletConfig(configValues, enabledWalletOptions),
    [configValues, enabledWalletOptions],
  );
  const effectiveEnabledWalletOptions = useMemo<WalletOption[] | "all">(() => {
    if (disallowedWallets.size === 0) return enabledWalletOptions;
    // "all" is a sentinel — to express "everything except the disallowed set"
    // we have to materialize. Use the studio's controllable list as the base;
    // the widget defaults to the same set when given "all".
    const base = enabledWalletOptions === "all" ? ALL_CONTROLLABLE_WALLETS : enabledWalletOptions;
    return base.filter((w) => !disallowedWallets.has(w));
  }, [enabledWalletOptions, disallowedWallets]);
  const hasSwapToAuth = useMemo(() => {
    if (useApiKeyAuth) return Boolean(apiKey.trim());
    return Boolean(widgetId.trim() && widgetKey.trim());
  }, [useApiKeyAuth, apiKey, widgetId, widgetKey]);

  const runtimeConfigSnapshot = JSON.stringify({
    apiBaseUrl,
    apiKey,
    apiKeys,
    devApiUrl,
    developMode,
    integrations,
    localMode,
    useApiKeyAuth,
    useV3SwapFlow,
    widgetId,
    widgetKey,
  });

  if (isHydrated && appliedRuntimeConfig.current !== runtimeConfigSnapshot) {
    applyRuntimeSkConfig({
      apiBaseUrl,
      apiKey,
      apiKeys,
      devApiUrl,
      developMode,
      integrations,
      localMode,
      useApiKeyAuth,
      useV3SwapFlow,
      widgetId,
      widgetKey,
    });
    appliedRuntimeConfig.current = runtimeConfigSnapshot;
  }

  return useMemo(
    () => ({
      allowDerivationSelection,
      apiBaseUrl,
      apiKey,
      colors,
      devApiUrl,
      developMode,
      disallowedWallets,
      effectiveEnabledWalletOptions,
      enabledChains,
      enabledWalletOptions,
      form,
      hasSwapToAuth,
      inputAsset,
      isHydrated,
      localMode,
      logoUrl,
      missingConfigSummaries,
      modes,
      outputAsset,
      quoteParams,
      requestParamsEnabled,
      showLogo,
      swapParams,
      useApiKeyAuth,
      useV3SwapFlow,
      widgetId,
      widgetKey,
    }),
    [
      allowDerivationSelection,
      apiBaseUrl,
      apiKey,
      colors,
      developMode,
      devApiUrl,
      effectiveEnabledWalletOptions,
      enabledChains,
      enabledWalletOptions,
      disallowedWallets,
      form,
      hasSwapToAuth,
      inputAsset,
      logoUrl,
      showLogo,
      isHydrated,
      localMode,
      missingConfigSummaries,
      modes,
      outputAsset,
      quoteParams,
      requestParamsEnabled,
      swapParams,
      useApiKeyAuth,
      useV3SwapFlow,
      widgetId,
      widgetKey,
    ],
  );
};
