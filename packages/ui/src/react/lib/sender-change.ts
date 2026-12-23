import type { Chain } from "@swapkit/helpers";
import { EVM_CHAINS } from "./chain-catalog";

export class SenderChangedError extends Error {
  constructor() {
    super("The account you’re sending from has changed. Check it and try again.");
  }
}

// Wallets sign with their current account, so an account switch that ends while a send or swap is open would go unnoticed.
export function assertSenderUnchanged(
  swapKit: { getAddress: (chain: Chain) => string },
  chain: Chain,
  reviewedSender: string,
) {
  const current = swapKit.getAddress(chain);
  // EVM wallets report the same account in different letter cases.
  const isSame = EVM_CHAINS.includes(chain)
    ? current.toLowerCase() === reviewedSender.toLowerCase()
    : current === reviewedSender;
  if (!isSame) throw new SenderChangedError();
}
