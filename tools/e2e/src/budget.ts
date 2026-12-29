export function parseSpendLimit(value = "50", name = "E2E_MAX_SPEND_USD") {
  const limit = Number(value);
  if (!(Number.isFinite(limit) && limit > 0)) throw new Error(`${name} must be a number above 0, not "${value}"`);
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

const MAX_SENT_USD = 2;

// Returns the new total of fees. An amount sent to our own seed is not spent, but a mistyped one would be
export function addSendFee({
  amountUsd,
  feeUsd,
  limit,
  maxFeeUsd = 1,
  spent,
}: {
  amountUsd: number;
  feeUsd: number;
  limit: number;
  maxFeeUsd?: number;
  spent: number;
}) {
  if (!(amountUsd <= MAX_SENT_USD)) throw new Error(`Refusing to send $${amountUsd}: the most is $${MAX_SENT_USD}`);
  if (!(feeUsd <= maxFeeUsd)) throw new Error(`Refusing to pay a fee of $${feeUsd}: the most is $${maxFeeUsd}`);
  const total = spent + feeUsd;
  if (!(total <= limit))
    throw new Error(`Refusing to send: this run would pay $${total.toFixed(2)} in fees of $${limit}`);
  return total;
}
