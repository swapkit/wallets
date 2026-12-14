"use client";

import type { Chain } from "@swapkit/helpers";
import { PlusIcon, ServerCogIcon, XIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { cn } from "../../lib/utils";
import { ChainIcon } from "../components/simple/chain-icon";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { InputField } from "../components/ui/input-field";
import { DevBadge } from "../components/ui/wallet-selection-field";
import { getChainName } from "../lib/chain-catalog";
import { isInvalidUrl, validBlockchairApiUrl } from "../lib/widget-sdk-config";
import type { ControlsStoreFieldValues } from "../types";
import {
  type ApiKeysRpcsValues,
  addableEndpointChains,
  type CustomEndpoint,
  countInvalidUrls,
  endpointError,
  endpointFieldFor,
  endpointHint,
  endpointKindLabel,
  hasApiKeysRpcsChanges,
  isInactiveUntilReload,
  listCustomEndpoints,
  newEndpoint,
  withEndpointUrl,
} from "./custom-endpoints";
import { StudioSectionHeader } from "./studio-section-header";
import { getAppliedFormValues, saveFormValuesAndReload } from "./use-swapkit-widget-controls-form";

type Form = UseFormReturn<ControlsStoreFieldValues>;

const urlInputClassName = "sk-ui-h-9 sk-ui-rounded-lg sk-ui-px-2.5 sk-ui-font-mono sk-ui-text-[13px]";

function describeStatus(values: ApiKeysRpcsValues, invalidCount: number) {
  if (invalidCount) return "Invalid URL";
  const endpointCount = listCustomEndpoints(values).filter(({ url }) => url.trim()).length;
  const parts = [
    values.apiKeys?.blockchair?.trim() || values.blockchairApiUrl?.trim() ? "Blockchair" : "",
    values.apiKeys?.blockfrost?.trim() ? "Blockfrost" : "",
    endpointCount ? `${endpointCount} endpoint${endpointCount === 1 ? "" : "s"}` : "",
  ];
  return parts.filter(Boolean).join(" · ") || "Default";
}

function Card({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className="sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
      <h3 className="sk-ui-m-0 sk-ui-px-0.5 sk-ui-text-xs sk-ui-font-medium sk-ui-text-muted-foreground">{title}</h3>
      <div className={cn("sk-ui-flex sk-ui-flex-col sk-ui-rounded-lg sk-ui-bg-bg-surface", className)}>{children}</div>
    </section>
  );
}

function KeyRow({
  label,
  caption,
  action,
  children,
}: {
  label: string;
  caption: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5 sk-ui-px-3 sk-ui-py-2.5">
      <div className="sk-ui-flex sk-ui-items-baseline sk-ui-gap-1.5">
        <span className="sk-ui-text-sm sk-ui-font-medium">{label}</span>
        <span className="sk-ui-whitespace-nowrap sk-ui-text-xs sk-ui-text-muted-foreground">{caption}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

function ApiKeysCard({
  form,
  blockchairApiUrl,
  proxyOpen,
  setProxyOpen,
}: {
  form: Form;
  blockchairApiUrl: string;
  proxyOpen: boolean;
  setProxyOpen: (open: boolean) => void;
}) {
  const showProxy = proxyOpen || !!blockchairApiUrl;
  const proxyInvalid = isInvalidUrl(blockchairApiUrl, validBlockchairApiUrl);

  const toggleProxy = () => {
    if (showProxy) form.setValue("blockchairApiUrl", "");
    setProxyOpen(!showProxy);
  };

  return (
    <Card className="sk-ui-divide-y sk-ui-divide-border" title="API keys">
      <KeyRow
        action={
          <button
            className="sk-ui-ml-auto sk-ui-shrink-0 sk-ui-whitespace-nowrap sk-ui-bg-transparent sk-ui-p-0 sk-ui-text-xs sk-ui-text-muted-foreground hover:sk-ui-text-foreground"
            onClick={toggleProxy}
            type="button">
            {showProxy ? "Use api.blockchair.com" : "Use your proxy"}
          </button>
        }
        caption="UTXO chains"
        label="Blockchair">
        <InputField
          aria-label="Blockchair API key"
          autoComplete="off"
          className={urlInputClassName}
          control={form.control}
          name="apiKeys.blockchair"
          placeholder="API key"
          spellCheck={false}
        />
        {showProxy && (
          <InputField
            aria-invalid={proxyInvalid}
            aria-label="Blockchair proxy URL"
            autoComplete="off"
            className={cn(urlInputClassName, proxyInvalid && "sk-ui-border-error-foreground")}
            control={form.control}
            name="blockchairApiUrl"
            placeholder="https://blockchair.yourdomain.com"
            spellCheck={false}
            type="url"
          />
        )}
      </KeyRow>
      <KeyRow caption="Cardano" label="Blockfrost">
        <InputField
          aria-label="Blockfrost project ID"
          autoComplete="off"
          className={urlInputClassName}
          control={form.control}
          name="apiKeys.blockfrost"
          placeholder="Project ID"
          spellCheck={false}
        />
      </KeyRow>
    </Card>
  );
}

function EndpointRow({
  endpoint,
  onChange,
  onRemove,
}: {
  endpoint: CustomEndpoint;
  onChange: (url: string) => void;
  onRemove: () => void;
}) {
  const name = getChainName(endpoint.chain);
  const error = endpointError(endpoint);

  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5 sk-ui-border-b sk-ui-border-border sk-ui-px-3 sk-ui-py-2.5">
      <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-2">
        <ChainIcon chain={endpoint.chain} className="sk-ui-size-5 sk-ui-shrink-0" />
        <span className="sk-ui-text-sm sk-ui-font-medium">{name}</span>
        <span className="sk-ui-text-xs sk-ui-text-muted-foreground">{endpointKindLabel(endpoint.field)}</span>
        <Button
          aria-label={`Remove ${name}`}
          className="sk-ui-ml-auto sk-ui-size-6 sk-ui-rounded-md"
          onClick={onRemove}
          size="unstyled"
          type="button"
          variant="ghost">
          <XIcon className="sk-ui-size-3.5" />
        </Button>
      </div>
      <Input
        aria-invalid={!!error}
        aria-label={`${name} URL`}
        autoComplete="off"
        className={cn(urlInputClassName, error && "sk-ui-border-error-foreground")}
        onChange={(event) => onChange(event.target.value)}
        placeholder="https://"
        spellCheck={false}
        type="url"
        value={endpoint.url}
      />
      <span className={cn("sk-ui-text-xs", error ? "sk-ui-text-error-foreground" : "sk-ui-text-muted-foreground")}>
        {error || endpointHint(endpoint)}
      </span>
    </div>
  );
}

function ChainPicker({ chains, onPick }: { chains: Chain[]; onPick: (chain: Chain) => void }) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const options = chains.filter((chain) => !search || getChainName(chain).toLowerCase().includes(search));

  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5 sk-ui-px-3 sk-ui-py-2.5">
      <Input
        aria-label="Search chain"
        autoFocus
        className="sk-ui-h-9 sk-ui-rounded-lg sk-ui-px-2.5 sk-ui-text-[13px]"
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search chain"
        value={query}
      />
      <div className="sk-ui-flex sk-ui-max-h-44 sk-ui-flex-col sk-ui-overflow-y-auto">
        {options.map((chain) => (
          <Button
            className="sk-ui-justify-start sk-ui-gap-2 sk-ui-rounded-md sk-ui-px-1 sk-ui-py-1.5 sk-ui-font-normal sk-ui-text-foreground"
            key={chain}
            onClick={() => onPick(chain)}
            size="unstyled"
            type="button"
            variant="ghost">
            <ChainIcon chain={chain} className="sk-ui-size-5 sk-ui-shrink-0" />
            {getChainName(chain)}
            <span className="sk-ui-ml-auto sk-ui-text-xs sk-ui-text-muted-foreground">
              {endpointKindLabel(endpointFieldFor(chain))}
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}

function CustomEndpointsCard({
  form,
  endpoints,
  picking,
  setPicking,
}: {
  form: Form;
  endpoints: CustomEndpoint[];
  picking: boolean;
  setPicking: (picking: boolean) => void;
}) {
  const setUrl = (endpoint: CustomEndpoint, url: string | undefined) => {
    if (endpoint.field === "rpcUrls") {
      form.setValue("rpcUrls", withEndpointUrl(form.getValues("rpcUrls"), endpoint.chain, url));
    } else {
      form.setValue("utxoDataProviders", withEndpointUrl(form.getValues("utxoDataProviders"), endpoint.chain, url));
    }
  };

  return (
    <Card title="Custom endpoints">
      {endpoints.map((endpoint) => (
        <EndpointRow
          endpoint={endpoint}
          key={`${endpoint.field}.${endpoint.chain}`}
          onChange={(url) => setUrl(endpoint, url)}
          onRemove={() => setUrl(endpoint, undefined)}
        />
      ))}

      {picking && (
        <ChainPicker
          chains={addableEndpointChains(endpoints)}
          onPick={(chain) => {
            setUrl(newEndpoint(chain), "");
            setPicking(false);
          }}
        />
      )}

      <Button
        className="sk-ui-justify-start sk-ui-gap-2 sk-ui-p-3 sk-ui-text-foreground"
        onClick={() => setPicking(!picking)}
        size="unstyled"
        type="button"
        variant="ghost">
        {picking ? (
          <XIcon className="sk-ui-size-4 sk-ui-text-muted-foreground" />
        ) : (
          <PlusIcon className="sk-ui-size-4 sk-ui-text-muted-foreground" />
        )}
        {picking ? "Cancel" : "Add endpoint"}
      </Button>
    </Card>
  );
}

export function ApiKeysRpcsSection({ form }: { form: Form }) {
  const [expanded, setExpanded] = useState(false);
  const [picking, setPicking] = useState(false);
  const [proxyOpen, setProxyOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [blockchair, blockchairApiUrl, blockfrost, rpcUrls, utxoDataProviders] = useWatch({
    control: form.control,
    name: ["apiKeys.blockchair", "blockchairApiUrl", "apiKeys.blockfrost", "rpcUrls", "utxoDataProviders"],
  });
  const values: ApiKeysRpcsValues = {
    apiKeys: { blockchair, blockfrost },
    blockchairApiUrl,
    rpcUrls,
    utxoDataProviders,
  };
  const applied = getAppliedFormValues();
  const endpoints = listCustomEndpoints(values);
  const invalidCount = countInvalidUrls(values);
  const dirty = hasApiKeysRpcsChanges(applied, values);
  const inactive = isInactiveUntilReload(applied.developMode, values);

  const discard = () => {
    form.setValue("apiKeys.blockchair", applied.apiKeys.blockchair ?? "");
    form.setValue("apiKeys.blockfrost", applied.apiKeys.blockfrost ?? "");
    form.setValue("blockchairApiUrl", applied.blockchairApiUrl);
    form.setValue("rpcUrls", { ...applied.rpcUrls });
    form.setValue("utxoDataProviders", { ...applied.utxoDataProviders });
    setPicking(false);
    setProxyOpen(false);
  };

  return (
    <section>
      <StudioSectionHeader
        expanded={expanded}
        icon={ServerCogIcon}
        onToggle={() => setExpanded((open) => !open)}
        status={describeStatus(values, invalidCount)}
        statusClassName={cn("sk-ui-min-w-0 sk-ui-truncate", invalidCount > 0 && "sk-ui-text-error-foreground")}
        title={
          <>
            API keys &amp; RPCs
            <DevBadge />
          </>
        }
        titleClassName="sk-ui-inline-flex sk-ui-shrink-0 sk-ui-items-center sk-ui-gap-1.5"
      />

      {expanded && (
        <div className="sk-ui-mt-2.5 sk-ui-flex sk-ui-flex-col sk-ui-gap-4">
          <p className="sk-ui-m-0 sk-ui-text-xs sk-ui-text-muted-foreground">
            Public: anyone using your widget can read these. Use restricted keys or a proxy.
          </p>

          <ApiKeysCard
            blockchairApiUrl={blockchairApiUrl ?? ""}
            form={form}
            proxyOpen={proxyOpen}
            setProxyOpen={setProxyOpen}
          />
          <CustomEndpointsCard endpoints={endpoints} form={form} picking={picking} setPicking={setPicking} />

          {dirty || inactive || applying ? (
            <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-2">
              <span
                className={cn(
                  "sk-ui-flex-1 sk-ui-text-xs",
                  invalidCount ? "sk-ui-text-error-foreground" : "sk-ui-text-muted-foreground",
                )}>
                {applying
                  ? "Reloading…"
                  : invalidCount
                    ? `${invalidCount} invalid URL${invalidCount === 1 ? "" : "s"}`
                    : dirty
                      ? "Unsaved changes"
                      : "Not active until reload"}
              </span>
              {dirty && (
                <Button disabled={applying} onClick={discard} size="xs" type="button" variant="ghost-strong">
                  Discard
                </Button>
              )}
              <Button
                disabled={invalidCount > 0 || applying}
                onClick={() => {
                  setApplying(true);
                  saveFormValuesAndReload();
                }}
                size="xs"
                type="button"
                variant="primary">
                Apply &amp; reload
              </Button>
            </div>
          ) : (
            <p className="sk-ui-m-0 sk-ui-text-xs sk-ui-text-muted-foreground">Changes apply after a page reload.</p>
          )}
        </div>
      )}
    </section>
  );
}
