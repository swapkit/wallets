import { AddressPathFlow } from "../components/address-path-flow";
import { getAddressPath } from "../hooks/use-address-path";
import { addressPathScope } from "../lib/address-path";
import type { MoreAction } from "./types";

export const addressPathAction: MoreAction = {
  getRow: ({ chain, swapKitState, walletsConfig }) => {
    const addressPath = getAddressPath(chain, { ...swapKitState, ...walletsConfig });
    return addressPath ? { sub: addressPathScope(addressPath.options), title: "Address path" } : null;
  },
  group: "Advanced",
  id: "address-path",
  Screen: AddressPathFlow,
};
