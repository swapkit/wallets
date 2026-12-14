import type { AssetValue } from "@swapkit/helpers";

const MIN_DECIMALS_ABOVE_ONE = 2;

function toPlainDecimal(raw: string) {
  const match = /^(-?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(raw.trim());
  if (!match) return null;
  const [, sign = "", intRaw = "", fracRaw = "", expRaw] = match;
  let digits = `${intRaw}${fracRaw}`;
  let point = intRaw.length + (expRaw ? Number(expRaw) : 0);
  if (point < 0) {
    digits = `${"0".repeat(-point)}${digits}`;
    point = 0;
  }
  if (point > digits.length) digits = digits.padEnd(point, "0");
  const integer = digits.slice(0, point).replace(/^0+(?=\d)/, "") || "0";
  return { fraction: digits.slice(point), integer, sign };
}

export function formatTokenAmountExact(
  value: AssetValue | string,
  significant = 6,
  { grouping = true }: { grouping?: boolean } = {},
) {
  const raw = typeof value === "string" ? value : value.getValue("string");
  const parts = toPlainDecimal(raw);
  if (!parts) return raw;

  const { integer, sign } = parts;
  let { fraction } = parts;

  if (integer !== "0") {
    fraction = fraction.slice(0, Math.max(MIN_DECIMALS_ABOVE_ONE, significant - integer.length));
  } else {
    const firstSignificant = fraction.search(/[1-9]/);
    fraction = firstSignificant === -1 ? "" : fraction.slice(0, firstSignificant + significant);
  }
  fraction = fraction.replace(/0+$/, "");

  const isZero = integer === "0" && !fraction;
  const groupedInteger = grouping ? integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : integer;

  return `${isZero ? "" : sign}${groupedInteger}${fraction ? `.${fraction}` : ""}`;
}

export function formatTokenAmountWithTicker(value: AssetValue, significant?: number) {
  return `${formatTokenAmountExact(value, significant)} ${value.ticker}`;
}
