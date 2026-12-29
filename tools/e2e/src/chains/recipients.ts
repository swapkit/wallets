import { Chain } from "@swapkit/helpers";
import { resolvedPathFor } from "../../../../packages/ui/src/react/lib/derivation-presets";
import type { WalletName } from "../wallets/launch";
import { addressAtPath, addressesFromSeed, notedAddress } from "./addresses";

// The account the widget moves to when the user picks the next one on its address path screen
export function secondAccount(chain: Chain, phrase: string) {
  const path = resolvedPathFor(chain, { accountIndex: 1, overrides: {} });
  const address = path && addressAtPath(chain, path, phrase);
  if (!address) throw new Error(`The second ${chain} account could not be derived`);
  return address;
}

type Sender = { chain: Chain; phrase: string; sender: string; walletName: WalletName };

// Always an account of the same seed, and not the sender's own wherever another one can be read
export function recipientOf({ chain, phrase, sender, walletName }: Sender) {
  if (chain === Chain.Starknet) return sender;
  // The keystore and OKX open different TON accounts from the same seed, so each one sends to the other
  if (chain === Chain.Ton) {
    const other =
      walletName === "keystore" ? notedAddress("okx", chain) : addressesFromSeed([chain], phrase)[chain]?.[0];
    return other ?? sender;
  }
  // OKX uses the Taproot account. What it sends is what the keystore and Trust, on the SegWit one, spend later
  if (chain === Chain.Bitcoin && walletName === "okx") {
    const segwit = addressAtPath(chain, "m/84'/0'/0'/0/0", phrase);
    if (!segwit) throw new Error("The SegWit Bitcoin account could not be derived");
    return segwit;
  }
  return secondAccount(chain, phrase);
}
