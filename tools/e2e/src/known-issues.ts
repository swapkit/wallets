import { test } from "@playwright/test";
import { Chain } from "@swapkit/helpers";
import { getChainName } from "../../../packages/ui/src/react/lib/chain-catalog";
import { FUNDS_TAG } from "./spending";

// For a beforeEach. The test must fail until the code it needs is merged: once it passes, Playwright asks to remove this
export function needsUnreleased(pullRequests: string) {
  if (process.env.E2E_UNRELEASED) return;
  const info = test.info();
  // Never spends to confirm a failure that is already known
  info.skip(info.tags.includes(FUNDS_TAG), `Needs ${pullRequests}`);
  info.fail(true, `Needs ${pullRequests}`);
}

type KnownIssue = { chains: Chain[]; feature: string; reason: string; wallets: string[] };

// Failures of the wallet mode tables that do not turn a run red
const KNOWN_ISSUES: KnownIssue[] = [
  {
    chains: [Chain.Avalanche, Chain.Berachain, Chain.Gnosis, Chain.Hyperevm, Chain.Robinhood, Chain.XLayer],
    feature: "connect",
    reason: "API-4968, MetaMask only connects the networks it already has",
    wallets: ["metamask"],
  },
  {
    chains: [Chain.Avalanche, Chain.BinanceSmartChain],
    feature: "send reaches the review",
    reason: "the fee is read from the network the wallet has active",
    wallets: ["bitget", "okx"],
  },
  { chains: [Chain.Ton], feature: "connect", reason: "the extension does not support TON", wallets: ["trust"] },
];

export function findKnownIssue(wallet: string, chainName: string, feature: string) {
  return KNOWN_ISSUES.find(
    (issue) =>
      issue.feature === feature &&
      issue.wallets.includes(wallet) &&
      issue.chains.some((chain) => getChainName(chain) === chainName),
  )?.reason;
}
