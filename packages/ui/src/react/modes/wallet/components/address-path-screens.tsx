"use client";

import { type Chain, UTXOScriptType } from "@swapkit/helpers";
import { Check } from "lucide-react";
import { useId } from "react";
import { cn } from "../../../../lib/utils";
import { ChainIcon } from "../../../components/simple/chain-icon";
import { Button } from "../../../components/ui/button";
import { Chip } from "../../../components/ui/chip";
import { IndexStepper } from "../../../components/ui/index-stepper";
import { Input } from "../../../components/ui/input";
import {
  type ChainDerivationConfig,
  type ChainDerivationOptions,
  type DerivationStandardId,
  derivationIssueFor,
  isIndexInRange,
  MAX_DERIVATION_INDEX,
  offersForcedScriptType,
  resolvedCustomPath,
} from "../../../lib/derivation-presets";
import { truncateMiddle } from "../../../lib/truncate";
import { type AddressPathTarget, defaultAddressPath, standardPathText } from "../lib/address-path";
import { FormNotice, StatusMessage } from "./drawer-feedback";
import { DrawerScreen, Hero, TokenMedia } from "./drawer-layout";
import { RadioMark, Row, RowGroup } from "./drawer-rows";

const MONO_SUB = "sk-ui-font-mono sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4";

function OptionRow({
  title,
  sub,
  checked,
  disabled,
  onSelect,
}: {
  title: string;
  sub: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <Row
      buttonProps={{ "aria-checked": checked, disabled, role: "radio" }}
      onClick={onSelect}
      trailing={<RadioMark checked={checked} />}
      value={
        <span className="sk-ui-flex sk-ui-flex-col">
          <span className="sk-ui-font-medium">{title}</span>
          <span className={MONO_SUB}>{sub}</span>
        </span>
      }
    />
  );
}

function SwitchNote() {
  return (
    <p className="sk-ui-m-0 sk-ui-mt-1 sk-ui-text-center sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">
      A different path is a different address with its own balance.
    </p>
  );
}

export function AddressPathSettings({
  options,
  current,
  selection,
  target,
  onChange,
  onOpenCustom,
  onReview,
  onBack,
}: {
  options: ChainDerivationOptions;
  current: ChainDerivationConfig;
  selection: ChainDerivationConfig;
  target: AddressPathTarget | null;
  onChange: (patch: Partial<ChainDerivationConfig>) => void;
  onOpenCustom: () => void;
  onReview: () => void;
  onBack: () => void;
}) {
  const isCustom = selection.standard === "custom";
  const currentIndex = current.index === "" ? 0 : current.index;
  const subFor = (standard: DerivationStandardId, path: string) =>
    standard === current.standard ? `${path} · Current` : path;
  const showsSlot = !!options.slot && !isCustom;
  const slotLabel = options.slot === "account" ? "Account" : "Index";

  return (
    <DrawerScreen
      footer={
        <>
          <Button disabled={!target || target.isCurrent} onClick={onReview} size="block" variant="primary">
            Review switch
          </Button>
          <SwitchNote />
        </>
      }
      onBack={onBack}
      title="Address path">
      <RowGroup title="Standard">
        <div className="sk-ui-contents" role="radiogroup">
          {options.standards.map(({ id, label, template }) => (
            <OptionRow
              checked={selection.standard === id}
              key={id}
              onSelect={() => onChange({ standard: id })}
              sub={subFor(id, standardPathText(template, options, currentIndex))}
              title={label}
            />
          ))}
          {options.customPath && (
            <OptionRow
              checked={isCustom}
              onSelect={onOpenCustom}
              sub={subFor("custom", isCustom && selection.customPath ? selection.customPath : "Type your own")}
              title="Custom path"
            />
          )}
        </div>
      </RowGroup>

      {showsSlot && (
        <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
          <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-3 sk-ui-rounded-lg sk-ui-bg-bg-surface sk-ui-p-3.5 sk-ui-text-sm">
            <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-1 sk-ui-flex-col">
              <span className="sk-ui-font-medium">{slotLabel}</span>
              <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">
                Which address of this standard
              </span>
            </span>
            <IndexStepper label={slotLabel} onChange={(index) => onChange({ index })} value={selection.index} />
          </div>
          {!isIndexInRange(selection.index) && (
            <span className="sk-ui-text-error-foreground sk-ui-text-xs">
              {`Enter a number between 0 and ${MAX_DERIVATION_INDEX}`}
            </span>
          )}
        </div>
      )}

      {showsSlot && target && (
        <RowGroup>
          <Row extra={<span className="sk-ui-font-mono sk-ui-text-xs">{target.path}</span>} value="Resulting path" />
        </RowGroup>
      )}
    </DrawerScreen>
  );
}

export function AddressPathCustom({
  chain,
  selection,
  target,
  onChange,
  onReview,
  onBack,
}: {
  chain: Chain;
  selection: ChainDerivationConfig;
  target: AddressPathTarget | null;
  onChange: (patch: Partial<ChainDerivationConfig>) => void;
  onReview: () => void;
  onBack: () => void;
}) {
  const id = useId();
  const issue = selection.customPath.trim() ? derivationIssueFor(chain, selection) : null;
  const isForcingSegWit = selection.forceScriptType === UTXOScriptType.P2WPKH;

  return (
    <DrawerScreen
      footer={
        <Button disabled={!target || target.isCurrent} onClick={onReview} size="block" variant="primary">
          Review switch
        </Button>
      }
      onBack={onBack}
      title="Custom path">
      <FormNotice tone="warning">
        Only use a custom path if you know exactly where your funds are. Other wallets may not find this address.
      </FormNotice>

      <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5">
        <label className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" htmlFor={id}>
          Derivation path
        </label>
        <Input
          aria-describedby={`${id}-help`}
          aria-invalid={issue !== null}
          autoComplete="off"
          autoFocus
          className="sk-ui-h-11 sk-ui-font-mono"
          id={id}
          onChange={(event) => onChange({ customPath: event.target.value })}
          placeholder={defaultAddressPath(chain)}
          spellCheck={false}
          value={selection.customPath}
          variant="filled"
        />
        <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" id={`${id}-help`}>
          Start with m/ and mark hardened levels with '.
        </span>

        {issue === "format" && (
          <span className="sk-ui-text-error-foreground sk-ui-text-xs">
            {`Enter a path this chain uses, for example ${defaultAddressPath(chain)}`}
          </span>
        )}

        {issue === "hardening" && (
          <span className="sk-ui-text-error-foreground sk-ui-text-xs">
            {`This path would derive as ${resolvedCustomPath(chain, selection.customPath)}. Type it with that hardening to use it.`}
          </span>
        )}
      </div>

      {offersForcedScriptType(chain, selection) && (
        <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
          <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">Address format</span>
          <div className="sk-ui-flex sk-ui-flex-wrap sk-ui-gap-1.5">
            <Chip onClick={() => onChange({ forceScriptType: undefined })} selected={!isForcingSegWit}>
              Follows the path
            </Chip>
            <Chip onClick={() => onChange({ forceScriptType: UTXOScriptType.P2WPKH })} selected={isForcingSegWit}>
              Force Native SegWit
            </Chip>
          </div>
        </div>
      )}
    </DrawerScreen>
  );
}

export function AddressPathConfirm({
  chain,
  chainName,
  target,
  deviceHint,
  requiresPassword,
  password,
  error,
  isPending,
  onPasswordChange,
  onSubmit,
  onCancel,
}: {
  chain: Chain;
  chainName: string;
  target: AddressPathTarget;
  deviceHint: string | null;
  requiresPassword: boolean;
  password: string;
  error: string | null;
  isPending: boolean;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const errorText = error && (
    <span className="sk-ui-text-error-foreground sk-ui-text-xs" id={`${id}-error`} role="alert">
      {error}
    </span>
  );

  return (
    <DrawerScreen
      footer={
        <Button
          disabled={requiresPassword && !password}
          isLoading={isPending}
          onClick={onSubmit}
          size="block"
          variant="primary">
          Switch
        </Button>
      }
      onBack={isPending ? undefined : onCancel}
      title="Confirm switch">
      <Hero
        amount={<span className="sk-ui-text-2xl sk-ui-leading-8">{target.label}</span>}
        label={`Switch ${chainName} to`}
        media={<TokenMedia size="lg" src={<ChainIcon chain={chain} className="sk-ui-size-12" />} />}
        sub={<span className="sk-ui-break-all sk-ui-font-mono sk-ui-text-xs">{target.path}</span>}
      />

      {requiresPassword ? (
        <form
          className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}>
          <label className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" htmlFor={id}>
            Keystore password
          </label>
          <Input
            aria-describedby={error ? `${id}-error` : undefined}
            aria-invalid={!!error}
            autoComplete="current-password"
            autoFocus
            className={cn("sk-ui-h-11", error && "sk-ui-border-error-foreground")}
            disabled={isPending}
            id={id}
            onChange={(event) => onPasswordChange(event.target.value)}
            type="password"
            value={password}
            variant="filled"
          />
          {errorText}
        </form>
      ) : (
        <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5">
          <p className="sk-ui-m-0 sk-ui-text-center sk-ui-text-muted-foreground sk-ui-text-sm">{deviceHint}</p>
          {errorText}
        </div>
      )}
    </DrawerScreen>
  );
}

export function AddressPathDone({
  chainName,
  title,
  text,
  address,
  path,
  onDone,
}: {
  chainName: string;
  title: string;
  text: string;
  address: string;
  path: string;
  onDone: () => void;
}) {
  return (
    <DrawerScreen
      footer={
        <Button autoFocus onClick={onDone} size="block" variant="primary">
          {`Back to ${chainName}`}
        </Button>
      }
      title="Address switched">
      <StatusMessage icon={Check} text={text} title={title} tone="success" />
      <RowGroup>
        <Row
          extra={
            <span className="sk-ui-font-mono sk-ui-text-xs" title={address}>
              {truncateMiddle(address, { end: 6, start: 8 })}
            </span>
          }
          value="Address"
        />
        <Row extra={<span className="sk-ui-font-mono sk-ui-text-xs">{path}</span>} value="Path" />
      </RowGroup>
    </DrawerScreen>
  );
}
