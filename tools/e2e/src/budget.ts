export function parseSpendLimit(value = "50") {
  const limit = Number(value);
  if (!(Number.isFinite(limit) && limit > 0))
    throw new Error(`E2E_MAX_SPEND_USD must be a number above 0, not "${value}"`);
  return limit;
}

// Returns the new total of the run. Anything that is not a clear yes refuses, NaN included
export function addToBudget({ limit, spent, usd }: { limit: number; spent: number; usd: number }) {
  if (!(usd > 0)) throw new Error("Refusing to swap: the widget shows no price for the amount");
  const total = spent + usd;
  if (!(total <= limit))
    throw new Error(`Refusing to swap $${usd}: this run already swapped $${spent.toFixed(2)} of $${limit}`);
  return total;
}
