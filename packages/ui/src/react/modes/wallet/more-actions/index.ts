import type { Chain } from "@swapkit/helpers";
import { useWalletsConfig } from "../../../swapkit-config-context";
import { useSwapKit } from "../../../swapkit-context";
import { addressPathAction } from "./address-path";
import { signMessageAction, verifyMessageAction } from "./messages";
import { nearAccountAction } from "./near-account";
import { nearNameAction } from "./near-name";
import type { MoreAction, MoreActionContext, MoreActionRow } from "./types";

export type { MoreAction, MoreActionContext, MoreActionScreenProps } from "./types";

// Rows show in this order, grouped by `group`; adding an action only needs a new entry here.
export const MORE_ACTIONS: readonly MoreAction[] = [
  addressPathAction,
  signMessageAction,
  verifyMessageAction,
  nearNameAction,
  nearAccountAction,
];

export function getMoreAction(id: string) {
  return MORE_ACTIONS.find((action) => action.id === id);
}

export function getAvailableMoreActions(context: MoreActionContext, actions: readonly MoreAction[] = MORE_ACTIONS) {
  return actions.flatMap((action): { action: MoreAction; row: MoreActionRow }[] => {
    const row = action.getRow(context);
    return row ? [{ action, row }] : [];
  });
}

export function useMoreActions(chain: Chain) {
  const swapKitState = useSwapKit();
  const walletsConfig = useWalletsConfig();

  return getAvailableMoreActions({ chain, swapKitState, walletsConfig });
}
