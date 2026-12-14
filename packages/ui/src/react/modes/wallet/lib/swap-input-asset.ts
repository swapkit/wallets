import { AssetValue, type Chain } from "@swapkit/helpers";

export function pickSwapInputAsset({
  chain,
  balances,
  usdOf,
}: {
  chain: Chain;
  balances: AssetValue[];
  usdOf: (balance: AssetValue) => number;
}) {
  const held = balances.filter((balance) => balance.gt(0));
  const pick =
    held.find((balance) => balance.isGasAsset) ??
    held.reduce<AssetValue | undefined>(
      (best, balance) => (!best || usdOf(balance) > usdOf(best) ? balance : best),
      undefined,
    );
  if (pick) return pick.toString();

  try {
    return AssetValue.from({ chain }).toString();
  } catch {
    return undefined;
  }
}
