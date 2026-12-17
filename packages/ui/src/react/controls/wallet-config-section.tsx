"use client";

import { WalletOption } from "@swapkit/helpers";
import { AlertTriangleIcon, ChevronRightIcon, ExternalLinkIcon, KeyRoundIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { type Control, Controller } from "react-hook-form";
import { cn } from "../../lib/utils";
import { WalletIcon } from "../components/simple/wallet-icon";
import { isExperimentalWallet } from "../lib/experimental-wallets";
import { type MissingConfigSummary, WALLET_CONFIG_REQUIREMENTS } from "../lib/wallet-config-requirements";
import type { ControlsStoreFieldValues } from "../types";
import { StudioSectionHeader } from "./studio-section-header";

// Ordered list driving the Wallet Configuration UI section. Hard-required first
// (connect throws without config), recommended-only after.
type WalletConfigField = { name: `apiKeys.${string}` | `integrations.${string}`; label: string; placeholder?: string };

type WalletConfigBlock = {
  /** WalletOption keyed in WALLET_CONFIG_REQUIREMENTS. */
  wallet: WalletOption;
  label: string;
  /** One-line description rendered under the wallet name in the redesigned row. */
  description: string;
  fields: ReadonlyArray<WalletConfigField>;
};

const WALLET_CONFIG_BLOCKS: ReadonlyArray<WalletConfigBlock> = [
  {
    description: "Required: Project ID",
    fields: [
      { label: "Project ID", name: "apiKeys.walletConnectProjectId", placeholder: "Project ID from cloud.reown.com" },
    ],
    label: "WalletConnect",
    wallet: WalletOption.WALLETCONNECT,
  },
  {
    description: "Required: API Key",
    fields: [{ label: "API Key", name: "apiKeys.xaman", placeholder: "API key from apps.xumm.dev" }],
    label: "Xaman (XRPL)",
    wallet: WalletOption.XAMAN,
  },
  {
    description: "Required: dApp definition, app name + version",
    fields: [
      {
        label: "dApp Definition Address",
        name: "integrations.radix.dAppDefinitionAddress",
        placeholder: "account_rdx128...",
      },
      { label: "Application Name", name: "integrations.radix.applicationName", placeholder: "Your App" },
      { label: "Application Version", name: "integrations.radix.applicationVersion", placeholder: "1.0.0" },
      { label: "Network ID", name: "integrations.radix.networkId", placeholder: "1 (mainnet) | 2 (stokenet)" },
      { label: "Network Name", name: "integrations.radix.networkName", placeholder: "mainnet" },
      {
        label: "Dashboard Base URL",
        name: "integrations.radix.dashboardBase",
        placeholder: "https://dashboard.radixdlt.com",
      },
    ],
    label: "Radix Wallet",
    wallet: WalletOption.RADIX_WALLET,
  },
  {
    description: "Required: manifest URL",
    fields: [
      {
        label: "Manifest URL",
        name: "integrations.tonConnect.manifestUrl",
        placeholder: "https://example.com/tonconnect-manifest.json",
      },
    ],
    label: "TON Connect",
    wallet: WalletOption.TON_CONNECT,
  },
  // KeepKey config is intentionally hidden for now; the wallet is not supported
  // in the hosted widget flow yet. Re-add the bridge/API fields here when that
  // support is ready.
  {
    description: "Required: App ID",
    fields: [{ label: "App ID", name: "apiKeys.passkeys", placeholder: "Issued by SwapKit" }],
    label: "Passkeys",
    wallet: WalletOption.PASSKEYS,
  },
  {
    description: "Recommended: app name + icon, shown in Trezor Suite",
    fields: [
      { label: "App Name", name: "integrations.trezor.appName", placeholder: "Your App" },
      { label: "App Icon URL", name: "integrations.trezor.appIcon", placeholder: "https://example.com/icon-64.png" },
      { label: "Email", name: "integrations.trezor.email", placeholder: "team@example.com" },
      { label: "App URL", name: "integrations.trezor.appUrl", placeholder: "https://example.com" },
    ],
    label: "Trezor",
    wallet: WalletOption.TREZOR,
  },
  {
    description: "Recommended: app name",
    fields: [
      { label: "App Name", name: "integrations.coinbase.appName", placeholder: "Your App" },
      { label: "App Logo URL", name: "integrations.coinbase.appLogoUrl", placeholder: "https://example.com/logo.png" },
    ],
    label: "Coinbase Wallet",
    wallet: WalletOption.COINBASE_WEB,
  },
  {
    description: "Required: dApp identifier",
    fields: [
      {
        label: "API Key",
        name: "integrations.ledgerWalletProvider.apiKey",
        placeholder: "Issued by Ledger — blank uses the shared default key",
      },
      {
        label: "dApp Identifier",
        name: "integrations.ledgerWalletProvider.dAppIdentifier",
        placeholder: "Registered with Ledger",
      },
    ],
    label: "Ledger Wallet",
    wallet: WalletOption.LEDGER_WALLET_PROVIDER,
  },
];

// Tighter than the shared <InputField/> (h-8, 11px label, surface bg) so a
// 5-field wallet-config block fits without scrolling.
const COMPACT_CONFIG_FIELD_CLASS =
  "sk-ui-h-8 sk-ui-rounded-[7px] sk-ui-border sk-ui-border-border sk-ui-bg-bg-surface sk-ui-px-2.5 sk-ui-text-[12px] sk-ui-text-foreground placeholder:sk-ui-text-muted-foreground focus:sk-ui-border-accent/50 focus-visible:sk-ui-outline-none";

function CompactConfigField({
  control,
  name,
  label,
  placeholder,
}: {
  control: Control<ControlsStoreFieldValues>;
  name: string;
  label: string;
  placeholder?: string;
}) {
  const id = `sk-wallet-config-${name.replace(/\./g, "-")}`;

  return (
    <Controller
      control={control as unknown as Control}
      name={name}
      render={({ field }) => (
        <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1">
          <label className="sk-ui-text-[11px] sk-ui-text-muted-foreground" htmlFor={id}>
            {label}
          </label>
          <input
            {...field}
            className={COMPACT_CONFIG_FIELD_CLASS}
            id={id}
            placeholder={placeholder}
            value={field.value ?? ""}
          />
        </div>
      )}
    />
  );
}

export function WalletConfigSection({
  control,
  developMode,
  missingConfigSummaries,
}: {
  control: Control<ControlsStoreFieldValues>;
  developMode: boolean | undefined;
  missingConfigSummaries: MissingConfigSummary[];
}) {
  const missingSummaryByWallet = useMemo(
    () => new Map(missingConfigSummaries.map((summary) => [summary.wallet, summary])),
    [missingConfigSummaries],
  );
  const visibleWalletConfigBlocks = useMemo(
    () => WALLET_CONFIG_BLOCKS.filter((block) => developMode || !isExperimentalWallet(block.wallet)),
    [developMode],
  );
  const visibleMissingConfigCount = useMemo(
    () => missingConfigSummaries.filter((summary) => developMode || !isExperimentalWallet(summary.wallet)).length,
    [developMode, missingConfigSummaries],
  );
  const requiredMissingCount = useMemo(
    () =>
      visibleWalletConfigBlocks.filter((block) => {
        return (missingSummaryByWallet.get(block.wallet)?.missingRequired.length ?? 0) > 0;
      }).length,
    [missingSummaryByWallet, visibleWalletConfigBlocks],
  );
  const walletConfigStatus =
    requiredMissingCount > 0
      ? `${requiredMissingCount} need config`
      : visibleMissingConfigCount > 0
        ? "Recommended fields missing"
        : "All set";
  const [walletConfigExpanded, setWalletConfigExpanded] = useState(false);
  const [expandedConfigRows, setExpandedConfigRows] = useState<Set<string>>(new Set());
  const toggleConfigRow = useCallback((label: string) => {
    setExpandedConfigRows((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }, []);

  return (
    <section>
      <StudioSectionHeader
        expanded={walletConfigExpanded}
        icon={KeyRoundIcon}
        onToggle={() => setWalletConfigExpanded((open) => !open)}
        status={
          <>
            {requiredMissingCount > 0 && <AlertTriangleIcon className="sk-ui-w-3 sk-ui-h-3" />}
            {walletConfigStatus}
          </>
        }
        statusClassName={cn(
          "sk-ui-tabular-nums sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1",
          requiredMissingCount > 0 && "sk-ui-text-error-foreground",
        )}
        title="Wallet configuration"
      />

      {walletConfigExpanded && (
        <div className="sk-ui-mt-2.5 sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
          {requiredMissingCount > 0 && (
            <div className="sk-ui-flex sk-ui-items-start sk-ui-gap-2 sk-ui-rounded-md sk-ui-border sk-ui-border-error-foreground/40 sk-ui-bg-error sk-ui-px-2.5 sk-ui-py-2 sk-ui-text-xs sk-ui-text-foreground">
              <AlertTriangleIcon className="sk-ui-w-3.5 sk-ui-h-3.5 sk-ui-shrink-0 sk-ui-mt-0.5 sk-ui-text-error-foreground" />
              <span>
                <strong className="sk-ui-text-foreground sk-ui-font-medium">
                  {requiredMissingCount} configuration item{requiredMissingCount === 1 ? "" : "s"} need
                  {requiredMissingCount === 1 ? "s" : ""} required fields
                </strong>{" "}
                to connect. Click each row to expand.
              </span>
            </div>
          )}

          <div className="sk-ui-flex sk-ui-flex-col">
            {[...visibleWalletConfigBlocks]
              .map((block) => {
                const requirement = WALLET_CONFIG_REQUIREMENTS[block.wallet];
                const summary = missingSummaryByWallet.get(block.wallet);
                const hasMissingRequired = (summary?.missingRequired.length ?? 0) > 0;
                const state: "needs-config" | "ready" = hasMissingRequired ? "needs-config" : "ready";
                return { block, requirement, state, summary };
              })
              .map(({ block, requirement, state }) => {
                const isOpen = expandedConfigRows.has(block.label);
                const tagText = state === "needs-config" ? "Needs config" : "Ready";
                const tagClasses =
                  state === "needs-config"
                    ? "sk-ui-bg-error sk-ui-text-error-foreground"
                    : "sk-ui-bg-accent/15 sk-ui-text-accent";
                // The status tag carries the urgency signal; the sub-line just needs the field hint.
                const subline = block.description.replace(/^(Required|Recommended):\s*/i, "");
                return (
                  <div
                    className="sk-ui-flex sk-ui-flex-col sk-ui-py-2.5 sk-ui-border-t sk-ui-border-border first:sk-ui-border-t-0"
                    key={block.label}>
                    <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-2.5">
                      <WalletIcon className="sk-ui-shrink-0 sk-ui-size-6 sk-ui-rounded-md" wallet={block.wallet} />
                      <div className="sk-ui-flex sk-ui-flex-col sk-ui-min-w-0 sk-ui-flex-1 sk-ui-gap-0.5">
                        <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-1.5">
                          <span className="sk-ui-text-sm sk-ui-font-medium sk-ui-text-foreground sk-ui-truncate">
                            {block.label}
                          </span>
                          <span
                            className={cn(
                              "sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1 sk-ui-rounded-full sk-ui-px-1.5 sk-ui-py-px sk-ui-text-[10px] sk-ui-font-semibold sk-ui-uppercase sk-ui-tracking-wider",
                              tagClasses,
                            )}>
                            {state === "needs-config" && <AlertTriangleIcon className="sk-ui-w-2.5 sk-ui-h-2.5" />}
                            {tagText}
                          </span>
                        </div>
                        <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-1 sk-ui-text-[11px] sk-ui-text-muted-foreground">
                          <span className="sk-ui-truncate">{subline}</span>
                          {requirement?.link && (
                            <>
                              <span aria-hidden>·</span>
                              <a
                                className="sk-ui-inline-flex sk-ui-shrink-0 sk-ui-items-center sk-ui-gap-0.5 sk-ui-text-foreground hover:sk-ui-underline"
                                href={requirement.link}
                                rel="noopener noreferrer"
                                target="_blank">
                                Learn more
                                <ExternalLinkIcon className="sk-ui-w-2.5 sk-ui-h-2.5" />
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="sk-ui-shrink-0 sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1.5">
                        <button
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? "Close" : "Configure"} ${block.label}`}
                          className={cn(
                            "sk-ui-inline-flex sk-ui-h-7 sk-ui-w-7 sk-ui-items-center sk-ui-justify-center sk-ui-rounded-md sk-ui-border sk-ui-bg-transparent sk-ui-text-muted-foreground sk-ui-transition-colors hover:sk-ui-text-foreground focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring",
                            isOpen ? "sk-ui-border-border-hover sk-ui-text-foreground" : "sk-ui-border-border",
                          )}
                          onClick={() => toggleConfigRow(block.label)}
                          type="button">
                          <ChevronRightIcon
                            className={cn(
                              "sk-ui-w-3.5 sk-ui-h-3.5 sk-ui-transition-transform sk-ui-duration-150",
                              isOpen && "sk-ui-rotate-90",
                            )}
                          />
                        </button>
                      </div>
                    </div>
                    {isOpen && (
                      <div className="sk-ui-mt-2 sk-ui-flex sk-ui-flex-col sk-ui-gap-2 sk-ui-pl-[34px]">
                        {block.fields.map((field) => (
                          <CompactConfigField
                            control={control}
                            key={field.name}
                            label={field.label}
                            name={field.name}
                            placeholder={field.placeholder}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </section>
  );
}
