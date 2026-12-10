import type { Chain, DerivationPathArray, UTXOScriptType } from "@swapkit/helpers";
import {
  buildChainPath,
  type ChainDerivationConfig,
  type ChainDerivationOptions,
  currentDerivationFor,
  DEFAULT_DERIVATION_SETTINGS,
  derivationIssueFor,
  derivationOptionsFor,
  forcedScriptTypeFor,
  isUTXOChain,
  resolvedCustomPath,
  resolvedPathFor,
} from "../../../lib/derivation-presets";

export type AddressPathCurrent = { path?: string; scriptType?: UTXOScriptType };

export type AddressPathTarget = {
  derivationPath: DerivationPathArray;
  scriptType?: UTXOScriptType;
  path: string;
  label: string;
  isCurrent: boolean;
};

export function defaultAddressPath(chain: Chain) {
  return resolvedPathFor(chain, DEFAULT_DERIVATION_SETTINGS) ?? "";
}

export function currentAddressPathSelection(chain: Chain, current: AddressPathCurrent): ChainDerivationConfig {
  const path = current.path ?? defaultAddressPath(chain);
  const derived = currentDerivationFor(chain, path);
  // A forced encoding only comes from a custom path, even when its levels match a standard.
  const { index, standard } = current.scriptType ? { ...derived, standard: "custom" as const } : derived;

  return {
    customPath: standard === "custom" ? (resolvedCustomPath(chain, path) ?? path) : "",
    forceScriptType: current.scriptType,
    index,
    standard,
  };
}

export function addressPathLabel(options: ChainDerivationOptions, selection: ChainDerivationConfig) {
  if (selection.standard === "custom") return "Custom path";

  const label = options.standards.find(({ id }) => id === selection.standard)?.label ?? "Custom path";

  return options.slot ? `${label} · #${selection.index === "" ? 0 : selection.index}` : label;
}

// Turns the screen's selection into what `switchKeystoreDerivation` needs, or null while it cannot be used.
export function resolveAddressPathSwitch(
  chain: Chain,
  selection: ChainDerivationConfig,
  current: AddressPathCurrent,
  options = derivationOptionsFor(chain),
): AddressPathTarget | null {
  if (!options) return null;

  const offered =
    selection.standard === "custom"
      ? options.customPath
      : options.standards.some(({ id }) => id === selection.standard);
  if (!offered) return null;

  const config = options.slot ? selection : { ...selection, index: currentAddressPathSelection(chain, current).index };
  if (derivationIssueFor(chain, config) !== null) return null;

  const derivationPath = buildChainPath(chain, config);
  const path = resolvedPathFor(chain, { accountIndex: config.index, overrides: { [chain]: config } });
  if (!(derivationPath && path)) return null;

  const scriptType = isUTXOChain(chain) ? forcedScriptTypeFor(chain, config) : undefined;
  const currentPath = current.path ?? defaultAddressPath(chain);
  const isCurrent =
    path === (resolvedCustomPath(chain, currentPath) ?? currentPath) && scriptType === current.scriptType;

  return { derivationPath, isCurrent, label: addressPathLabel(options, config), path, scriptType };
}

export function standardPathText(template: string, options: ChainDerivationOptions, index: number) {
  return options.slot ? template : template.replace("{index}", String(index));
}

export function addressPathScope({ customPath, slot, standards }: ChainDerivationOptions) {
  const parts = [standards.length > 1 ? "standard" : null, slot, customPath ? "custom path" : null].filter(
    (part): part is string => part !== null,
  );
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} or ${parts.at(-1)}` : (parts[0] ?? "");

  return text.charAt(0).toUpperCase() + text.slice(1);
}
