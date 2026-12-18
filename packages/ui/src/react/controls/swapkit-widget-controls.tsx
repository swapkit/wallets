"use client";

import { AssetValue, type Chain } from "@swapkit/helpers";
import {
  AlertTriangleIcon,
  ArrowDownUpIcon,
  CheckIcon,
  ChevronRightIcon,
  CodeIcon,
  CoinsIcon,
  InfoIcon,
  LinkIcon,
  MoonIcon,
  PaletteIcon,
  SlidersIcon,
  SunIcon,
  Wallet2Icon,
} from "lucide-react";
import { useCallback, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import { cn } from "../../lib/utils";
import { SwapKitLogoHorizontalWhite } from "../assets/swapkit-logo-horizontal-white";
import { SwapAssetItem } from "../components/composable/swap-asset-item";
import { SwapAssetSelectTokenDialog } from "../components/composable/swap-asset-select";
import { ChainIcon } from "../components/simple/chain-icon";
import { Button } from "../components/ui/button";
import { ColorPickerField } from "../components/ui/color-picker-field";
import { FontFamilyField } from "../components/ui/font-family-field";
import { InputField } from "../components/ui/input-field";
import { RadiusField } from "../components/ui/radius-field";
import { Separator } from "../components/ui/separator";
import { SnippetGenerator } from "../components/ui/snippet-generator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { ToggleField } from "../components/ui/toggle-field";
import { ALL_CONTROLLABLE_WALLETS, WalletSelectionField } from "../components/ui/wallet-selection-field";
import { showModal } from "../hooks/use-modal";
import { ALL_CONTROLLABLE_CHAINS, CHAIN_CATALOG, CHAIN_PRESETS, pickDefaultAssetPair } from "../lib/chain-catalog";
import { isDevToolingEnabled, setDevToolingOverride, subscribeDevTooling } from "../lib/node-env";
import { SwapKitConfigProvider } from "../swapkit-config-context";
import type { ControlsStoreFieldValues } from "../types";
import { ApiKeysRpcsSection } from "./api-keys-rpcs-section";
import { DeveloperSettingsSection } from "./developer-settings-section";
import { ExperimentalModesSection } from "./experimental-modes-section";
import { StudioSectionHeader } from "./studio-section-header";
import { type Mode, PRESETS, type Preset, type PresetColors } from "./theme-presets";
import { useSwapKitWidgetControlsForm } from "./use-swapkit-widget-controls-form";
import { WalletConfigSection } from "./wallet-config-section";

const COLOR_TOKENS = [
  { label: "Background", name: "colorPrimary", placeholder: "140 6% 8%" },
  { label: "Surface", name: "colorSecondary", placeholder: "120 3% 13%" },
  { label: "Accent", name: "colorAccent", placeholder: "140 87% 79%" },
  { label: "Button", name: "colorPrimaryButton", placeholder: "0 0% 100% / 0.92" },
  { label: "Button Text", name: "colorPrimaryButtonText", placeholder: "140 6% 8%" },
  { label: "Text", name: "colorText", placeholder: "0 0% 100% / 0.92" },
  { label: "Muted Text", name: "colorMutedText", placeholder: "0 0% 100% / 0.64" },
  { label: "Border", name: "colorBorder", placeholder: "0 0% 100% / 0.12" },
  { label: "Hover", name: "colorBgHover", placeholder: "0 0% 100% / 0.08" },
  { label: "Active", name: "colorBgActive", placeholder: "0 0% 100% / 0.12" },
  { label: "Overlay", name: "colorBgOverlay", placeholder: "0 0% 0% / 0.8" },
  { label: "Success", name: "colorSuccess", placeholder: "142 71% 45%" },
  { label: "Warning", name: "colorWarning", placeholder: "48 96% 53%" },
  { label: "Error", name: "colorError", placeholder: "0 91% 74%" },
  { label: "Info", name: "colorInfo", placeholder: "213 94% 68%" },
] as const satisfies ReadonlyArray<{ name: keyof ControlsStoreFieldValues; label: string; placeholder: string }>;

// Extra request params are merged (spread) into request bodies, so the text
// must parse to a plain JSON object — arrays and scalars can't be spread.
function getParamsJsonError(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return 'Must be a JSON object, e.g. { "slippage": 3 }';
    }
    return null;
  } catch {
    return "Invalid JSON — the params are not sent until this parses.";
  }
}

function enabledCountLabel(enabled: number, total: number) {
  if (enabled === total) return `All ${total} enabled`;
  if (enabled === 0) return "None enabled";
  return `${enabled} of ${total} enabled`;
}

function assetTicker(asset: string | undefined) {
  if (!asset) return "—";
  return AssetValue.from({ asset }).ticker ?? asset;
}

function pairPreview(input: string | undefined, output: string | undefined) {
  try {
    return `${assetTicker(input)} → ${assetTicker(output)}`;
  } catch {
    return null;
  }
}

type SwapKitWidgetControlsProps = {
  /** Show the developer settings (API endpoints, dev mode, request params). Defaults to the SwapKit dev/stage studio hosts. */
  devTooling?: boolean;
};

export function SwapKitWidgetControls({ devTooling }: SwapKitWidgetControlsProps = {}) {
  // Layout effects run before the form's hydration effect, so saved developer overrides are kept
  useLayoutEffect(() => {
    setDevToolingOverride(devTooling);
    return () => setDevToolingOverride(undefined);
  }, [devTooling]);
  const devToolingEnabled = useSyncExternalStore(subscribeDevTooling, isDevToolingEnabled, () => false);
  const {
    apiBaseUrl,
    devApiUrl,
    developMode,
    disallowedWallets,
    effectiveEnabledWalletOptions,
    enabledChains,
    enabledWalletOptions,
    form,
    inputAsset,
    isHydrated,
    localMode,
    missingConfigSummaries,
    outputAsset,
    quoteParams,
    requestParamsEnabled,
    allowDerivationSelection,
    swapParams,
    useApiKeyAuth,
  } = useSwapKitWidgetControlsForm();

  const quoteParamsError = getParamsJsonError(quoteParams);
  const swapParamsError = getParamsJsonError(swapParams);

  const totalWallets = ALL_CONTROLLABLE_WALLETS.length;
  const enabledWalletCount = Array.isArray(effectiveEnabledWalletOptions)
    ? effectiveEnabledWalletOptions.length
    : totalWallets;
  const walletStatusText = enabledCountLabel(enabledWalletCount, totalWallets);

  // Open by default when the user has already customised the selection so they
  // see what's currently on; otherwise stay collapsed and let them opt in.
  const [walletsExpanded, setWalletsExpanded] = useState(() => enabledWalletOptions !== "all");

  // --- Default Assets section --------------------------------------------
  // Smart defaults = the form leaves inputAsset / outputAsset empty so the
  // widget's pickDefaultAssetPair runs at mount. Turning the toggle off seeds
  // the form with the current auto-pair so the user has a starting point to
  // tweak; turning it back on clears both fields.
  const smartDefaultsOn = !inputAsset && !outputAsset;

  const effectiveChainsForPicker = useMemo<ReadonlyArray<Chain>>(() => {
    if (enabledChains === "all") return ALL_CONTROLLABLE_CHAINS;
    return enabledChains;
  }, [enabledChains]);

  const defaultPairPreview = useMemo(() => {
    const pair = pickDefaultAssetPair(effectiveChainsForPicker);
    if (!pair.hasUsableDefault) return null;
    return pairPreview(pair.input, pair.output);
  }, [effectiveChainsForPicker]);

  const selectedPairPreview = useMemo(() => {
    if (smartDefaultsOn) return null;
    return pairPreview(inputAsset, outputAsset);
  }, [smartDefaultsOn, inputAsset, outputAsset]);

  const defaultAssetsStatus = smartDefaultsOn ? "Auto" : (selectedPairPreview ?? "Custom");
  const [defaultAssetsExpanded, setDefaultAssetsExpanded] = useState(() => !smartDefaultsOn);

  const handleSmartDefaultsToggle = useCallback(() => {
    if (smartDefaultsOn) {
      // Turning OFF — seed with the auto-picked pair so the slots have a
      // sensible starting point. User can then pick to override.
      const pair = pickDefaultAssetPair(effectiveChainsForPicker);
      form.setValue("inputAsset", pair.input, { shouldDirty: true });
      form.setValue("outputAsset", pair.output, { shouldDirty: true });
    } else {
      // Turning ON — clear both. pickDefaultAssetPair runs at widget mount.
      form.setValue("inputAsset", "", { shouldDirty: true });
      form.setValue("outputAsset", "", { shouldDirty: true });
    }
  }, [smartDefaultsOn, effectiveChainsForPicker, form]);

  const handlePickAsset = useCallback(
    async (which: "input" | "output") => {
      const { confirmed, data } = await showModal<string>(
        // The dialog reads chains from useWalletsConfig, which lives in
        // SwapKitConfigProvider. The studio's controls panel renders outside
        // the widget's provider, so we wrap with our own here using the form's
        // enabled chains/wallets — the picker filter then matches what the
        // embedded widget will actually allow.
        <SwapKitConfigProvider
          allowDerivationSelection={allowDerivationSelection}
          chains={enabledChains}
          wallets={effectiveEnabledWalletOptions}>
          <SwapAssetSelectTokenDialog isOutputSelect={which === "output"} sellAsset={inputAsset || undefined} />
        </SwapKitConfigProvider>,
      );
      if (!confirmed) return;
      form.setValue(which === "input" ? "inputAsset" : "outputAsset", data, { shouldDirty: true });
    },
    [form, enabledChains, effectiveEnabledWalletOptions, allowDerivationSelection, inputAsset],
  );

  const handleFlipAssets = useCallback(() => {
    const nextInput = outputAsset;
    const nextOutput = inputAsset;
    form.setValue("inputAsset", nextInput, { shouldDirty: true });
    form.setValue("outputAsset", nextOutput, { shouldDirty: true });
  }, [inputAsset, outputAsset, form]);

  // Theme mode is component-only state — it picks which colour set ships out of the
  // selected preset, but isn't persisted in the form schema. Active preset is null
  // until the user clicks a card; "freeform" edits leave it null so toggling mode
  // alone never clobbers in-progress work.
  const [mode, setMode] = useState<Mode>("dark");
  const [activePreset, setActivePreset] = useState<Preset | null>(null);

  const applyPresetColors = useCallback(
    (colors: PresetColors) => {
      for (const [key, value] of Object.entries(colors) as Array<[keyof PresetColors, string]>) {
        form.setValue(key, value, { shouldDirty: true });
      }
    },
    [form],
  );

  const applyPreset = useCallback(
    (preset: Preset) => {
      setActivePreset(preset);
      applyPresetColors(preset[mode]);
    },
    [applyPresetColors, mode],
  );

  const handleModeChange = useCallback(
    (next: Mode) => {
      setMode(next);
      if (activePreset) applyPresetColors(activePreset[next]);
    },
    [activePreset, applyPresetColors],
  );

  const handleAuthModeChange = useCallback(
    (next: "widget" | "api") => {
      form.setValue("useApiKeyAuth", next === "api", { shouldDirty: true });
    },
    [form],
  );

  const enabledChainList = useMemo(
    () => (enabledChains === "all" ? [...ALL_CONTROLLABLE_CHAINS] : enabledChains),
    [enabledChains],
  );
  const enabledChainSet = useMemo(() => new Set(enabledChainList), [enabledChainList]);
  const totalChains = ALL_CONTROLLABLE_CHAINS.length;
  const enabledChainCount = enabledChains === "all" ? totalChains : enabledChainList.length;

  const setChainList = useCallback(
    (next: ReadonlyArray<Chain>) => {
      // Re-normalise to the "all" sentinel when every chain is on so the snippet
      // and runtime resolver stay terse instead of emitting a 30-entry array.
      const normalised: Chain[] | "all" = next.length === ALL_CONTROLLABLE_CHAINS.length ? "all" : [...next];
      form.setValue("enabledChains", normalised, { shouldDirty: true });
    },
    [form],
  );

  const toggleChain = useCallback(
    (chain: Chain) => {
      const baseline = enabledChains === "all" ? [...ALL_CONTROLLABLE_CHAINS] : [...enabledChainList];
      const exists = baseline.includes(chain);
      const next = exists ? baseline.filter((c) => c !== chain) : [...baseline, chain];
      setChainList(next);
    },
    [enabledChains, enabledChainList, setChainList],
  );

  const applyChainPreset = useCallback((preset: ReadonlyArray<Chain>) => setChainList([...preset]), [setChainList]);

  const defaultPairUsable = useMemo(
    () => (enabledChains === "all" ? true : pickDefaultAssetPair(enabledChainList).hasUsableDefault),
    [enabledChains, enabledChainList],
  );

  const chainsStatusText = enabledCountLabel(enabledChainCount, totalChains);

  const [chainsExpanded, setChainsExpanded] = useState(() => enabledChains !== "all");

  // Reset preserves auth fields — colours and toggles snap back, credentials stay.
  const handleReset = useCallback(() => {
    const { widgetId, widgetKey, apiKey, useApiKeyAuth: keepAuthMode } = form.getValues();
    form.reset(undefined, { keepDefaultValues: true });
    form.setValue("widgetId", widgetId);
    form.setValue("widgetKey", widgetKey);
    form.setValue("apiKey", apiKey);
    form.setValue("useApiKeyAuth", keepAuthMode);
  }, [form]);

  const authMode: "widget" | "api" = useApiKeyAuth ? "api" : "widget";

  return (
    <div className="swapkit-ui-preflight swapkit-controls-sidebar sk-ui-bg-background sk-ui-flex sk-ui-flex-col sk-ui-h-full">
      <div className="sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-gap-3 sk-ui-px-4 sk-ui-pt-4 sk-ui-pb-3 sk-ui-border-b sk-ui-border-border">
        <SwapKitLogoHorizontalWhite className="sk-ui-h-5 sk-ui-w-auto" />
        <span className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
          Widget Studio
        </span>
      </div>

      <Tabs className="sk-ui-flex-1 sk-ui-flex sk-ui-flex-col sk-ui-min-h-0" defaultValue="settings">
        <div className="sk-ui-px-4 sk-ui-pt-3">
          <TabsList className="sk-ui-grid sk-ui-grid-cols-3 sk-ui-gap-1.5 sk-ui-bg-white/[0.04] sk-ui-p-1.5 sk-ui-h-auto sk-ui-rounded-lg sk-ui-w-full">
            <TabsTrigger
              className="sk-ui-text-white/[0.92] sk-ui-bg-transparent data-[state=active]:sk-ui-bg-bg-active sk-ui-h-auto sk-ui-py-1.5 sk-ui-rounded-md sk-ui-flex sk-ui-items-center sk-ui-gap-1.5"
              value="settings">
              <SlidersIcon className="sk-ui-w-3.5 sk-ui-h-3.5" /> Settings
            </TabsTrigger>
            <TabsTrigger
              className="sk-ui-text-white/[0.92] sk-ui-bg-transparent data-[state=active]:sk-ui-bg-bg-active sk-ui-h-auto sk-ui-py-1.5 sk-ui-rounded-md sk-ui-flex sk-ui-items-center sk-ui-gap-1.5"
              value="design">
              <PaletteIcon className="sk-ui-w-3.5 sk-ui-h-3.5" /> Design
            </TabsTrigger>
            <TabsTrigger
              className="sk-ui-text-white/[0.92] sk-ui-bg-transparent data-[state=active]:sk-ui-bg-bg-active sk-ui-h-auto sk-ui-py-1.5 sk-ui-rounded-md sk-ui-flex sk-ui-items-center sk-ui-gap-1.5"
              value="integrate">
              <CodeIcon className="sk-ui-w-3.5 sk-ui-h-3.5" /> Integrate
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent
          className="sk-ui-flex-1 sk-ui-overflow-y-auto sk-ui-px-4 sk-ui-py-4 sk-ui-flex sk-ui-flex-col sk-ui-gap-5"
          style={{ scrollbarGutter: "stable" }}
          value="design">
          <section>
            <div className="sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-mb-2">
              <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
                Presets
              </h3>
              <div
                aria-label="Theme mode"
                className="sk-ui-inline-flex sk-ui-p-0.5 sk-ui-bg-card sk-ui-border sk-ui-border-border sk-ui-rounded-md"
                role="radiogroup">
                {/* biome-ignore lint/a11y/useSemanticElements: icon-only segmented toggle — buttons + role=radio match the spec and stay style-scoped */}
                <button
                  aria-checked={mode === "dark"}
                  aria-label="Dark mode"
                  className={cn(
                    "sk-ui-inline-flex sk-ui-items-center sk-ui-justify-center sk-ui-w-7 sk-ui-h-6 sk-ui-rounded sk-ui-bg-transparent sk-ui-transition-colors focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring",
                    mode === "dark"
                      ? "sk-ui-bg-background sk-ui-text-foreground sk-ui-shadow-sm sk-ui-ring-1 sk-ui-ring-border"
                      : "sk-ui-text-muted-foreground hover:sk-ui-text-foreground",
                  )}
                  onClick={() => handleModeChange("dark")}
                  role="radio"
                  type="button">
                  <MoonIcon className="sk-ui-w-3 sk-ui-h-3" />
                </button>
                {/* biome-ignore lint/a11y/useSemanticElements: icon-only segmented toggle — buttons + role=radio match the spec and stay style-scoped */}
                <button
                  aria-checked={mode === "light"}
                  aria-label="Light mode"
                  className={cn(
                    "sk-ui-inline-flex sk-ui-items-center sk-ui-justify-center sk-ui-w-7 sk-ui-h-6 sk-ui-rounded sk-ui-bg-transparent sk-ui-transition-colors focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring",
                    mode === "light"
                      ? "sk-ui-bg-background sk-ui-text-foreground sk-ui-shadow-sm sk-ui-ring-1 sk-ui-ring-border"
                      : "sk-ui-text-muted-foreground hover:sk-ui-text-foreground",
                  )}
                  onClick={() => handleModeChange("light")}
                  role="radio"
                  type="button">
                  <SunIcon className="sk-ui-w-3 sk-ui-h-3" />
                </button>
              </div>
            </div>
            <div className="sk-ui-grid sk-ui-grid-cols-3 sk-ui-gap-2">
              {PRESETS.map((preset) => {
                const swatch = preset[mode];
                const isActive = activePreset?.name === preset.name;
                return (
                  <button
                    className={cn(
                      "sk-ui-flex sk-ui-flex-col sk-ui-items-start sk-ui-gap-1.5 sk-ui-p-2 sk-ui-rounded-lg sk-ui-border sk-ui-bg-card sk-ui-transition-colors hover:sk-ui-border-accent/30",
                      isActive ? "sk-ui-border-accent/60" : "sk-ui-border-border",
                    )}
                    key={preset.name}
                    onClick={() => applyPreset(preset)}
                    type="button">
                    <div className="sk-ui-flex sk-ui-gap-0.5 sk-ui-w-full">
                      {(
                        [
                          ["primary", swatch.colorPrimary],
                          ["secondary", swatch.colorSecondary],
                          ["accent", swatch.colorAccent],
                        ] as const
                      ).map(([role, c]) => (
                        <span
                          className="sk-ui-flex-1 sk-ui-h-4 sk-ui-rounded-sm"
                          key={role}
                          style={{ background: c ? `hsl(${c})` : "transparent" }}
                        />
                      ))}
                    </div>
                    <span className="sk-ui-text-xs sk-ui-font-medium">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground sk-ui-mb-2">
              Theme Colors
            </h3>
            <p className="sk-ui-text-xs sk-ui-text-muted-foreground sk-ui-mb-3">
              Click any token to open the picker, or enter HSL directly.
            </p>
            <div className="sk-ui-grid sk-ui-grid-cols-2 sk-ui-gap-2">
              {COLOR_TOKENS.map((token) => (
                <ColorPickerField
                  control={form.control}
                  key={token.name}
                  label={token.label}
                  name={token.name}
                  placeholder={token.placeholder}
                />
              ))}
            </div>
          </section>

          <section className="sk-ui-flex sk-ui-flex-col sk-ui-gap-3">
            <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
              Shape
            </h3>
            <RadiusField
              control={form.control}
              description="Base radius for rounded surfaces, buttons, and dialogs."
              label="Border Radius"
              name="borderRadius"
            />
          </section>

          <section className="sk-ui-flex sk-ui-flex-col sk-ui-gap-3">
            <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
              Typography
            </h3>
            <FontFamilyField
              control={form.control}
              description="CSS font-family stack applied to the widget root."
              label="Font Family"
              name="fontFamily"
            />
          </section>

          <section className="sk-ui-flex sk-ui-flex-col sk-ui-gap-3">
            <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
              Branding
            </h3>
            <ToggleField
              control={form.control}
              description="The Powered by SwapKit logo remains in the footer when the header logo is hidden."
              label="Show logo"
              name="showLogo"
            />
            <InputField
              control={form.control}
              description="Optional logo shown in the widget header. The Powered by SwapKit watermark stays visible."
              label="Logo URL"
              name="logoUrl"
              placeholder="https://example.com/logo.png"
              type="url"
            />
          </section>
        </TabsContent>

        <TabsContent
          className="sk-ui-flex-1 sk-ui-overflow-y-auto sk-ui-px-4 sk-ui-py-4 sk-ui-flex sk-ui-flex-col sk-ui-gap-5"
          style={{ scrollbarGutter: "stable" }}
          value="settings">
          <section className="sk-ui-flex sk-ui-flex-col sk-ui-gap-3">
            <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
              Authentication
            </h3>

            <div className="sk-ui-grid sk-ui-grid-cols-2 sk-ui-gap-1 sk-ui-bg-white/[0.04] sk-ui-p-1 sk-ui-rounded-md">
              <button
                className={`sk-ui-py-1.5 sk-ui-px-3 sk-ui-rounded sk-ui-text-xs sk-ui-font-medium sk-ui-transition-colors ${
                  authMode === "widget"
                    ? "sk-ui-bg-bg-active sk-ui-text-foreground"
                    : "sk-ui-text-muted-foreground hover:sk-ui-text-foreground"
                }`}
                onClick={() => handleAuthModeChange("widget")}
                type="button">
                Widget Key
              </button>
              <button
                className={`sk-ui-py-1.5 sk-ui-px-3 sk-ui-rounded sk-ui-text-xs sk-ui-font-medium sk-ui-transition-colors ${
                  authMode === "api"
                    ? "sk-ui-bg-bg-active sk-ui-text-foreground"
                    : "sk-ui-text-muted-foreground hover:sk-ui-text-foreground"
                }`}
                onClick={() => handleAuthModeChange("api")}
                type="button">
                API Key
              </button>
            </div>

            {authMode === "widget" ? (
              <>
                <InputField
                  control={form.control}
                  label="Widget ID"
                  name="widgetId"
                  placeholder="00000000-0000-0000-0000-000000000000"
                />
                <InputField
                  control={form.control}
                  description={
                    <>
                      Find both in your{" "}
                      <Button asChild className="sk-ui-h-auto sk-ui-p-0 sk-ui-text-xs" variant="link">
                        <a href="https://docs.swapkit.dev" rel="noopener noreferrer" target="_blank">
                          dashboard
                        </a>
                      </Button>
                      .
                    </>
                  }
                  label="Widget Key"
                  name="widgetKey"
                  placeholder="Enter your widget key"
                />
              </>
            ) : (
              <InputField
                control={form.control}
                description="Use an API key for server-side or testing."
                label="API Key"
                name="apiKey"
                placeholder="Enter your API key"
              />
            )}
          </section>

          <Separator />

          {developMode && (
            <>
              <ExperimentalModesSection control={form.control} />
              <Separator />
            </>
          )}

          <section>
            <StudioSectionHeader
              expanded={defaultAssetsExpanded}
              icon={CoinsIcon}
              onToggle={() => setDefaultAssetsExpanded((open) => !open)}
              status={defaultAssetsStatus}
              title="Default assets"
            />

            {defaultAssetsExpanded && (
              <div className="sk-ui-mt-3 sk-ui-flex sk-ui-flex-col sk-ui-gap-5">
                {/* Smart defaults toggle row */}
                <div className="sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-gap-4">
                  <div className="sk-ui-flex-1 sk-ui-space-y-0.5">
                    <div className="sk-ui-text-sm sk-ui-font-medium sk-ui-text-foreground">Smart defaults</div>
                    <div className="sk-ui-text-xs sk-ui-text-muted-foreground">
                      Let the widget choose the starting pair from the enabled chains.
                    </div>
                  </div>
                  <button
                    aria-checked={smartDefaultsOn}
                    aria-label="Use smart defaults"
                    className={cn(
                      "sk-ui-relative sk-ui-inline-flex sk-ui-h-6 sk-ui-w-11 sk-ui-shrink-0 sk-ui-cursor-pointer sk-ui-rounded-full sk-ui-border-2 sk-ui-border-transparent sk-ui-transition-colors",
                      "focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring focus-visible:sk-ui-ring-offset-2",
                      smartDefaultsOn ? "sk-ui-bg-accent" : "sk-ui-bg-white/10",
                    )}
                    onClick={handleSmartDefaultsToggle}
                    role="switch"
                    type="button">
                    <span
                      className={cn(
                        "sk-ui-pointer-events-none sk-ui-block sk-ui-h-5 sk-ui-w-5 sk-ui-rounded-full sk-ui-bg-background sk-ui-shadow-lg sk-ui-ring-0 sk-ui-transition-transform",
                        smartDefaultsOn ? "sk-ui-translate-x-5" : "sk-ui-translate-x-0",
                      )}
                    />
                  </button>
                </div>

                {smartDefaultsOn ? (
                  <p className="sk-ui-text-xs sk-ui-text-muted-foreground sk-ui-leading-relaxed">
                    {defaultPairPreview ? (
                      <>
                        The widget will preselect{" "}
                        <span className="sk-ui-font-medium sk-ui-text-foreground">{defaultPairPreview}</span> for the
                        current chain set. Turn off Smart defaults to set a specific pair.
                      </>
                    ) : (
                      <>
                        The widget will auto-pick a starting pair from the enabled chains. Turn off Smart defaults to
                        set a specific pair.
                      </>
                    )}
                  </p>
                ) : (
                  <div className="sk-ui-relative sk-ui-flex sk-ui-flex-col sk-ui-gap-2.5">
                    <DefaultAssetSlot asset={inputAsset} label="Input" onClick={() => handlePickAsset("input")} />

                    <button
                      aria-label="Swap default input and output"
                      className="sk-ui-absolute sk-ui-left-1/2 sk-ui-top-1/2 sk-ui-z-10 sk-ui--translate-x-1/2 sk-ui--translate-y-1/2 sk-ui-flex sk-ui-size-8 sk-ui-items-center sk-ui-justify-center sk-ui-rounded-md sk-ui-border sk-ui-border-border sk-ui-bg-background sk-ui-text-muted-foreground sk-ui-transition-colors hover:sk-ui-border-accent/40 hover:sk-ui-text-accent"
                      onClick={handleFlipAssets}
                      type="button">
                      <ArrowDownUpIcon className="sk-ui-size-4" />
                    </button>

                    <DefaultAssetSlot asset={outputAsset} label="Output" onClick={() => handlePickAsset("output")} />
                  </div>
                )}
              </div>
            )}
          </section>

          <Separator />

          <section>
            <StudioSectionHeader
              expanded={chainsExpanded}
              icon={LinkIcon}
              onToggle={() => setChainsExpanded((open) => !open)}
              status={chainsStatusText}
              statusClassName="sk-ui-tabular-nums"
              title="Chains"
            />

            {chainsExpanded && (
              <div className="sk-ui-mt-2.5 sk-ui-flex sk-ui-flex-col sk-ui-gap-2.5">
                <div className="sk-ui-flex sk-ui-items-start sk-ui-gap-2 sk-ui-rounded-md sk-ui-border sk-ui-border-accent/20 sk-ui-bg-accent/[0.06] sk-ui-px-2.5 sk-ui-py-2 sk-ui-text-[11.5px] sk-ui-text-muted-foreground">
                  <InfoIcon className="sk-ui-w-3.5 sk-ui-h-3.5 sk-ui-shrink-0 sk-ui-mt-0.5 sk-ui-text-accent" />
                  <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-0.5">
                    <span>
                      Disabling a chain hides it from the asset selector. Wallets will be disabled if{" "}
                      <strong className="sk-ui-text-foreground sk-ui-font-medium">
                        none of their supported chains remain enabled
                      </strong>
                      .
                    </span>
                  </div>
                </div>

                {!defaultPairUsable && (
                  <div className="sk-ui-flex sk-ui-items-start sk-ui-gap-2 sk-ui-rounded-md sk-ui-border sk-ui-border-error-foreground/40 sk-ui-bg-error sk-ui-px-2.5 sk-ui-py-2 sk-ui-text-[11.5px] sk-ui-text-foreground">
                    <AlertTriangleIcon className="sk-ui-w-3.5 sk-ui-h-3.5 sk-ui-shrink-0 sk-ui-mt-0.5 sk-ui-text-error-foreground" />
                    <span>
                      {enabledChainCount === 0 ? (
                        <>
                          <strong className="sk-ui-font-medium">No chains enabled.</strong> The widget can't operate
                          without at least one chain.
                        </>
                      ) : (
                        <>
                          <strong className="sk-ui-font-medium">No token pairs available</strong> on the enabled chain.
                          SwapKit doesn't route on-chain swaps for native-only chains — enable a second chain or pick
                          one with stablecoin support (Ethereum, Arbitrum, Base, Optimism, Polygon, Avalanche, BNB
                          Chain, Solana, Tron).
                        </>
                      )}
                    </span>
                  </div>
                )}

                <div className="sk-ui-flex sk-ui-flex-wrap sk-ui-gap-1">
                  {CHAIN_PRESETS.map((preset) => {
                    // A preset is "active" when the user's selection matches it 1:1.
                    const presetSet = new Set(preset.chains);
                    const isAllPreset = preset.id === "all";
                    const matchesAll = isAllPreset && enabledChains === "all";
                    const matchesExact =
                      !isAllPreset &&
                      enabledChainList.length === preset.chains.length &&
                      enabledChainList.every((c) => presetSet.has(c));
                    const isActive = matchesAll || matchesExact;
                    return (
                      <button
                        aria-pressed={isActive}
                        className={cn(
                          "sk-ui-inline-flex sk-ui-items-center sk-ui-rounded-full sk-ui-border sk-ui-px-2.5 sk-ui-py-1 sk-ui-text-[11.5px] sk-ui-transition-colors focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring",
                          isActive
                            ? "sk-ui-border-accent/40 sk-ui-bg-accent/15 sk-ui-text-foreground"
                            : "sk-ui-border-border sk-ui-bg-transparent sk-ui-text-muted-foreground hover:sk-ui-bg-bg-hover hover:sk-ui-text-foreground",
                        )}
                        key={preset.id}
                        onClick={() => applyChainPreset(preset.chains)}
                        type="button">
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-1.5 sk-ui-text-[11.5px] sk-ui-text-muted-foreground">
                  <button
                    className="sk-ui-text-foreground hover:sk-ui-underline focus-visible:sk-ui-outline-none"
                    onClick={() => applyChainPreset(ALL_CONTROLLABLE_CHAINS)}
                    type="button">
                    Select all
                  </button>
                  <span aria-hidden>·</span>
                  <button
                    className="sk-ui-text-foreground hover:sk-ui-underline focus-visible:sk-ui-outline-none"
                    onClick={() => applyChainPreset([])}
                    type="button">
                    Clear
                  </button>
                  <span className="sk-ui-ml-auto sk-ui-tabular-nums">
                    {enabledChainCount} / {totalChains}
                  </span>
                </div>

                <div className="sk-ui-grid sk-ui-grid-cols-2 sk-ui-gap-1.5">
                  {CHAIN_CATALOG.map(({ chain, name }) => {
                    const isOn = enabledChainSet.has(chain);
                    return (
                      <button
                        aria-pressed={isOn}
                        className={cn(
                          "sk-ui-flex sk-ui-items-center sk-ui-gap-2 sk-ui-rounded-md sk-ui-border sk-ui-px-2 sk-ui-py-1.5 sk-ui-text-left sk-ui-transition-colors focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring",
                          isOn
                            ? "sk-ui-border-accent/30 sk-ui-bg-accent/[0.10]"
                            : "sk-ui-border-border sk-ui-bg-transparent hover:sk-ui-bg-bg-hover",
                        )}
                        key={chain}
                        onClick={() => toggleChain(chain)}
                        type="button">
                        <ChainIcon chain={chain} className="sk-ui-shrink-0 sk-ui-h-4 sk-ui-w-4" />
                        <span
                          className="sk-ui-flex-1 sk-ui-text-[12px] sk-ui-text-foreground sk-ui-truncate"
                          title={name}>
                          {name}
                        </span>
                        <CheckIcon
                          className={cn(
                            "sk-ui-w-3.5 sk-ui-h-3.5 sk-ui-shrink-0 sk-ui-text-accent sk-ui-transition-opacity",
                            isOn ? "sk-ui-opacity-100" : "sk-ui-opacity-0",
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <Separator />

          <section>
            <StudioSectionHeader
              expanded={walletsExpanded}
              icon={Wallet2Icon}
              onToggle={() => setWalletsExpanded((open) => !open)}
              status={walletStatusText}
              statusClassName="sk-ui-tabular-nums"
              title="Enabled wallets"
            />

            {walletsExpanded && (
              <div className="sk-ui-mt-2.5 sk-ui-flex sk-ui-flex-col sk-ui-gap-1">
                <WalletSelectionField
                  control={form.control}
                  disallowedWallets={disallowedWallets}
                  name="enabledWalletOptions"
                  showExperimental={developMode}
                />

                <div className="sk-ui-mt-3 sk-ui-border-t sk-ui-border-border sk-ui-pt-3">
                  <ToggleField
                    control={form.control}
                    description="Let people pick a wallet index per chain, a standard, or a custom path"
                    label="Derivation path selection"
                    name="allowDerivationSelection"
                  />
                </div>
              </div>
            )}
          </section>

          <Separator />

          <WalletConfigSection
            control={form.control}
            developMode={developMode}
            missingConfigSummaries={missingConfigSummaries}
          />

          {developMode && (
            <>
              <Separator />
              <ApiKeysRpcsSection form={form} />
            </>
          )}

          {devToolingEnabled && (
            <>
              <Separator />
              <DeveloperSettingsSection
                apiBaseUrl={apiBaseUrl}
                control={form.control}
                devApiUrl={devApiUrl}
                developMode={developMode}
                isHydrated={isHydrated}
                localMode={localMode}
                quoteParamsError={quoteParamsError}
                requestParamsEnabled={requestParamsEnabled}
                swapParamsError={swapParamsError}
              />
            </>
          )}
        </TabsContent>

        <TabsContent
          className="sk-ui-flex-1 sk-ui-overflow-y-auto sk-ui-px-4 sk-ui-py-4 sk-ui-flex sk-ui-flex-col sk-ui-gap-5"
          style={{ scrollbarGutter: "stable" }}
          value="integrate">
          <section>
            <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground sk-ui-mb-2">
              Embed Snippet
            </h3>
            <p className="sk-ui-text-xs sk-ui-text-muted-foreground sk-ui-mb-3">
              Drop this into your site's HTML — colors and wallet config are baked in.
            </p>
            <SnippetGenerator control={form.control} effectiveEnabledWalletOptions={effectiveEnabledWalletOptions} />
          </section>
        </TabsContent>
      </Tabs>

      <div className="sk-ui-flex sk-ui-items-center sk-ui-justify-end sk-ui-px-4 sk-ui-py-3 sk-ui-border-t sk-ui-border-border sk-ui-bg-black/20">
        <Button disabled={!form.formState.isDirty} onClick={handleReset} size="sm" variant="ghost">
          Reset
        </Button>
      </div>
    </div>
  );
}

/**
 * Default Assets picker slot — visually mirrors the asset rows in the widget
 * itself (icon + ticker + chain via SwapAssetItem) but the click handler opens
 * SwapAssetSelectTokenDialog so the studio reuses the widget's actual picker
 * UX instead of forking a parallel one.
 */
function DefaultAssetSlot({ asset, label, onClick }: { asset: string; label: string; onClick: () => void }) {
  return (
    <button
      className="sk-ui-w-full sk-ui-rounded-lg sk-ui-border sk-ui-border-border sk-ui-bg-secondary sk-ui-p-3 sk-ui-text-left sk-ui-transition-colors hover:sk-ui-border-foreground/20"
      onClick={onClick}
      type="button">
      <div className="sk-ui-text-[11px] sk-ui-font-semibold sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
        {label}
      </div>
      <div className="sk-ui-mt-1.5 sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-gap-2">
        {asset ? (
          <SwapAssetItem asset={asset} />
        ) : (
          <span className="sk-ui-text-sm sk-ui-text-muted-foreground">Choose asset…</span>
        )}
        <ChevronRightIcon className="sk-ui-size-4 sk-ui-shrink-0 sk-ui-text-muted-foreground" />
      </div>
    </button>
  );
}
