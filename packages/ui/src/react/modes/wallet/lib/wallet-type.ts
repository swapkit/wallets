import { WalletOption } from "@swapkit/helpers";
import type { BalanceDetails } from "../../../types";

const WALLET_OPTIONS: ReadonlySet<string> = new Set(Object.values(WalletOption));

function isWalletOption(value: unknown): value is WalletOption {
  return typeof value === "string" && WALLET_OPTIONS.has(value);
}

export function getWalletType(balances: readonly BalanceDetails[] | undefined) {
  const walletType = balances?.[0]?.wallet?.walletType;
  return isWalletOption(walletType) ? walletType : null;
}
