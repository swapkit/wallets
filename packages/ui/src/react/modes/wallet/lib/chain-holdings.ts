import type { AssetValue } from "@swapkit/helpers";
import { formatTokenAmountWithTicker } from "../../../lib/format-token-amount-exact";

const NESTED_HOLDINGS_LIMIT = 3;

export function summarizeChainHoldings<T extends { balance: AssetValue }>({
  balances,
  usdOf,
  limit = NESTED_HOLDINGS_LIMIT,
}: {
  balances: T[];
  usdOf: (balance: AssetValue) => number | null;
  limit?: number;
}) {
  const held = balances
    .map((entry, index) => {
      const usd = usdOf(entry.balance);
      return { entry, index, usd: usd === null || Number.isFinite(usd) ? usd : 0 };
    })
    .filter(({ entry }) => entry.balance.gt(0))
    .sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0) || a.index - b.index);

  const [first] = held;
  const fallbackTicker = balances[0]?.balance.ticker ?? "";
  const label =
    held.length > 1
      ? `${held.length} tokens`
      : first
        ? formatTokenAmountWithTicker(first.entry.balance)
        : `0 ${fallbackTicker}`.trim();

  const nested = held.length > 1 ? held.slice(0, limit).map(({ entry, usd }) => ({ ...entry, usd })) : [];

  return { heldCount: held.length, label, moreCount: held.length > 1 ? held.length - nested.length : 0, nested };
}
