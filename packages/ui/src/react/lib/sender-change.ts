import type { Chain } from "@swapkit/helpers";
import { EVM_CHAINS } from "./chain-catalog";

export class SenderChangedError extends Error {
  constructor() {
    super("The account you’re sending from has changed. Check it and try again.");
  }
}

type Client = { getAddress: (chain: Chain) => string };

// While a send or swap is open, its account can be switched, or its client replaced by one with other wallets.
export function assertSenderUnchanged({
  activeClient,
  chain,
  reviewedSender,
  swapKit,
}: {
  activeClient: Client | null;
  chain: Chain;
  reviewedSender: string;
  swapKit: Client;
}) {
  if (swapKit !== activeClient) throw new SenderChangedError();
  const current = swapKit.getAddress(chain);
  // EVM wallets report the same account in different letter cases.
  const isSame = EVM_CHAINS.includes(chain)
    ? current.toLowerCase() === reviewedSender.toLowerCase()
    : current === reviewedSender;
  if (!isSame) throw new SenderChangedError();
}
