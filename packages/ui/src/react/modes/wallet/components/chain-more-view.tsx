"use client";

import type { Chain } from "@swapkit/helpers";
import { getChainName } from "../../../lib/chain-catalog";
import { useMoreActions } from "../more-actions";
import { DrawerScreen } from "./drawer-layout";
import { MediaRow, RowGroup } from "./drawer-rows";

export function ChainMoreView({
  chain,
  onBack,
  onOpenAction,
}: {
  chain: Chain;
  onBack: () => void;
  onOpenAction: (actionId: string) => void;
}) {
  const actions = useMoreActions(chain);
  const groups = [...new Set(actions.map(({ action }) => action.group))];

  return (
    <DrawerScreen onBack={onBack} title={`${getChainName(chain)} actions`}>
      {groups.map((group) => (
        <RowGroup key={group} title={group}>
          {actions
            .filter(({ action }) => action.group === group)
            .map(({ action, row }) => (
              <MediaRow
                key={action.id}
                media={null}
                onClick={() => onOpenAction(action.id)}
                sub={row.sub}
                title={row.title}
              />
            ))}
        </RowGroup>
      ))}
    </DrawerScreen>
  );
}
