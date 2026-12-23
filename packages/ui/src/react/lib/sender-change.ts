import type { Chain } from "@swapkit/helpers";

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
  // EVM wallets report the same account in different letter cases
  if (swapKit.getAddress(chain).toLowerCase() !== reviewedSender.toLowerCase()) throw new SenderChangedError();
}
