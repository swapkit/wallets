import { Chain } from "@swapkit/helpers";
import { NearAccountFlow } from "../components/near-account-flow";
import { isNamedNearAccount } from "../lib/near-name";
import type { MoreAction } from "./types";

export const nearAccountAction: MoreAction = {
  getRow: ({ chain, swapKitState: { canSwitchKeystoreDerivation, swapKit } }) => {
    if (chain !== Chain.Near || !canSwitchKeystoreDerivation(chain)) return null;
    const address = swapKit?.getAddress(chain);
    return {
      sub: isNamedNearAccount(address) ? `Using ${address}` : "Use a name you already own",
      title: "Use a .near name",
    };
  },
  group: "Names",
  id: "near-account",
  Screen: NearAccountFlow,
};
