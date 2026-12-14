import type { AssetValue } from "@swapkit/helpers";

const DECIMAL_PATTERN = /^(\d*)(?:\.(\d*))?$/;

function splitDecimal(value: string) {
  const match = DECIMAL_PATTERN.exec(value);
  return match ? { fraction: match[2] ?? "", integer: match[1] ?? "" } : null;
}

export function getAssetDecimals(balance: AssetValue) {
  return balance.decimal ?? 18;
}

export function decimalToUnits(value: string, decimals: number) {
  const parts = splitDecimal(value);
  if (!parts || value === "" || value === ".") return null;
  if (parts.fraction.length > decimals) return null;
  return BigInt(`${parts.integer || "0"}${parts.fraction.padEnd(decimals, "0")}`);
}

export function normalizeAmountInput(value: string, decimals: number) {
  const normalized = value.replace(",", ".");
  const parts = splitDecimal(normalized);
  return parts && parts.fraction.length <= decimals ? normalized : null;
}

export function parseSendAmount(balance: AssetValue | null, input: string) {
  if (!balance || !input || !splitDecimal(input)) return null;
  try {
    return balance.set(input);
  } catch {
    return null;
  }
}
