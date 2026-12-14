import { Chain } from "@swapkit/helpers";
import { isNamedNearAccount, NearAccountFlow } from "../components/near-account-flow";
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
