import { Chain } from "@swapkit/helpers";
import { NearNameFlow } from "../components/near-name-flow";
import type { MoreAction } from "./types";

export const nearNameAction: MoreAction = {
  getRow: ({ chain, swapKitState: { checkIfChainConnected, swapKit } }) =>
    chain === Chain.Near && checkIfChainConnected(chain) && typeof swapKit?.near?.nearNames?.register === "function"
      ? { sub: "Create a name.near account", title: "Register .near name" }
      : null,
  group: "Names",
  id: "near-name",
  Screen: NearNameFlow,
};
