"use client";

import type { AssetValue, Chain } from "@swapkit/helpers";
import { useState } from "react";
import { getChainName } from "../../../lib/chain-catalog";
import type { ChainDerivationConfig, ChainDerivationOptions } from "../../../lib/derivation-presets";
import { formatTokenAmountWithTicker } from "../../../lib/format-token-amount-exact";
import { deviceSwitchHint } from "../../../lib/hardware-derivation";
import { connectErrorMessage } from "../../../lib/keystore-connect-error";
import { useSwapKit } from "../../../swapkit-context";
import type { BalanceDetails } from "../../../types";
import { useAddressPath } from "../hooks/use-address-path";
import { resolveAddressPathSwitch } from "../lib/address-path";
import { isNamedNearAccount } from "../lib/near-name";
import { AddressPathConfirm, AddressPathCustom, AddressPathDone, AddressPathSettings } from "./address-path-screens";

type Step = "settings" | "custom" | "confirm";

type Switched = { address: string; path: string; title: string; previousGas?: AssetValue; previousName: string };

function previousAddressName(options: ChainDerivationOptions, from: ChainDerivationConfig, to: ChainDerivationConfig) {
  if (from.standard === "custom") return "previous";

  const label = options.standards.find(({ id }) => id === from.standard)?.label ?? "previous";

  return options.slot && from.standard === to.standard ? `${label} #${from.index}` : label;
}

function switchedText(newBalance: AssetValue | undefined, oldBalance: AssetValue | undefined, previousName: string) {
  const balance = newBalance ? `Its balance is ${formatTokenAmountWithTicker(newBalance)}.` : "";
  const kept =
    oldBalance?.gt(0) && `Your ${formatTokenAmountWithTicker(oldBalance)} is still in the ${previousName} address.`;

  return [balance, kept].filter(Boolean).join(" ");
}

export function AddressPathFlow({
  chain,
  balances,
  onBack,
  onExit,
}: {
  chain: Chain;
  balances: BalanceDetails[];
  onBack: () => void;
  onExit: () => void;
}) {
  const { swapKit, switchDeviceDerivation, switchKeystoreDerivation } = useSwapKit();
  const addressPath = useAddressPath(chain);
  const chainName = getChainName(chain);

  const [step, setStep] = useState<Step>("settings");
  const [selection, setSelection] = useState(() => addressPath?.selection);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [switched, setSwitched] = useState<Switched | null>(null);

  const gasBalance = balances.find(({ balance }) => balance.isGasAsset)?.balance;

  if (switched) {
    return (
      <AddressPathDone
        address={switched.address}
        chainName={chainName}
        onDone={onExit}
        path={switched.path}
        text={switchedText(gasBalance, switched.previousGas, switched.previousName)}
        title={switched.title}
      />
    );
  }

  if (!(addressPath && selection)) return null;

  const { current, device, options } = addressPath;
  const target = resolveAddressPathSwitch(chain, selection, current, options);
  const deviceHint = device ? deviceSwitchHint(device, chainName) : null;
  const isCustom = selection.standard === "custom";

  const update = (patch: Partial<ChainDerivationConfig>) => setSelection({ ...selection, ...patch });

  const leaveConfirm = () => {
    setPassword("");
    setError(null);
    setStep(isCustom ? "custom" : "settings");
  };

  const submit = async () => {
    if (!target || isPending || !(device || password)) return;

    setIsPending(true);
    setError(null);
    const previousGas = gasBalance;
    const previousAddress = swapKit?.getAddress(chain);
    const previousName =
      previousAddress && isNamedNearAccount(previousAddress)
        ? previousAddress
        : previousAddressName(options, addressPath.selection, selection);

    try {
      const { address } = device
        ? await switchDeviceDerivation({ chain, derivationPath: target.derivationPath })
        : await switchKeystoreDerivation({
            chain,
            derivationPath: target.derivationPath,
            password,
            scriptType: target.scriptType,
          });

      setPassword("");
      setSwitched({
        address,
        path: target.path,
        previousGas,
        previousName,
        title: `${chainName} now uses ${isCustom ? "a custom path" : target.label}`,
      });
    } catch (switchError) {
      setError(connectErrorMessage(switchError, device ? `Could not switch the address. ${deviceHint}` : undefined));
    } finally {
      setIsPending(false);
    }
  };

  if (step === "confirm" && target) {
    return (
      <AddressPathConfirm
        chain={chain}
        chainName={chainName}
        deviceHint={deviceHint}
        error={error}
        isPending={isPending}
        onCancel={leaveConfirm}
        onPasswordChange={(value) => {
          setPassword(value);
          setError(null);
        }}
        onSubmit={() => void submit()}
        password={password}
        requiresPassword={!device}
        target={target}
      />
    );
  }

  if (step === "custom") {
    return (
      <AddressPathCustom
        chain={chain}
        onBack={() => setStep("settings")}
        onChange={update}
        onReview={() => setStep("confirm")}
        selection={selection}
        target={target}
      />
    );
  }

  return (
    <AddressPathSettings
      current={addressPath.selection}
      onBack={onBack}
      onChange={(patch) => update({ ...patch, forceScriptType: undefined })}
      onOpenCustom={() => {
        update({ customPath: selection.customPath || (target?.path ?? ""), standard: "custom" });
        setStep("custom");
      }}
      onReview={() => setStep("confirm")}
      options={options}
      selection={selection}
      target={target}
    />
  );
}
