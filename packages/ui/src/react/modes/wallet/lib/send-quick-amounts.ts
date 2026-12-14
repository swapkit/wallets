import type { AssetValue } from "@swapkit/helpers";
import { shortenAmountDecimals } from "../../../lib/max-amount";
import { decimalToUnits, getAssetDecimals } from "./amount-input";

const PERCENTS = [25, 50] as const;

export type QuickAmountKey = (typeof PERCENTS)[number] | "max";

export type QuickAmountOption = { key: QuickAmountKey; label: string; disabled: boolean };

function getPercentUnits(balance: AssetValue, percent: number) {
  return (balance.getBaseValue("bigint") * BigInt(percent)) / 100n;
}

function unitsToDecimal(units: bigint, decimals: number) {
  if (decimals === 0) return units.toString();
  const padded = units.toString().padStart(decimals + 1, "0");
  const integer = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).replace(/0+$/, "");
  return fraction ? `${integer}.${fraction}` : integer;
}

export function getPercentAmount(balance: AssetValue, percent: number) {
  const units = getPercentUnits(balance, percent);
  return units > 0n ? unitsToDecimal(units, getAssetDecimals(balance)) : null;
}

export function getQuickAmount(balance: AssetValue, key: QuickAmountKey) {
  return getPercentAmount(balance, key === "max" ? 100 : key);
}

export function getQuickAmountOptions({
  balance,
  hasMax = false,
}: {
  balance: AssetValue;
  hasMax?: boolean;
}): QuickAmountOption[] {
  const keys: QuickAmountKey[] = hasMax ? [...PERCENTS, "max"] : [...PERCENTS];
  return keys.map((key) => ({
    disabled: getQuickAmount(balance, key) === null,
    key,
    label: key === "max" ? "Max" : `${key}%`,
  }));
}

export function getSelectedQuickAmount({
  amountInput,
  balance,
  isMaxSelected = false,
}: {
  amountInput: string;
  balance: AssetValue;
  isMaxSelected?: boolean;
}): QuickAmountKey | null {
  const typed = decimalToUnits(amountInput, getAssetDecimals(balance));
  if (!typed) return null;
  // Max stays selected only while the field still holds the full balance it filled in.
  if (isMaxSelected && typed === balance.getBaseValue("bigint")) return "max";
  const match = PERCENTS.find((percent) => getPercentUnits(balance, percent) === typed);
  return match ?? null;
}

// A quick amount keeps its exact value for sending but shows shortened, like Max in the swap panel.
export function getQuickAmountField(amountInput: string, selected: QuickAmountKey | null) {
  const display = selected && amountInput ? shortenAmountDecimals(amountInput) : amountInput;
  return { display, full: display === amountInput ? undefined : amountInput };
}
