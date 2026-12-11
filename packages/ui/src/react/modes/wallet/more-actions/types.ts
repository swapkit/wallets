import type { Chain } from "@swapkit/helpers";
import type { ReactNode } from "react";
import type { useWalletsConfig } from "../../../swapkit-config-context";
import type { useSwapKit } from "../../../swapkit-context";
import type { BalanceDetails } from "../../../types";

export type MoreActionContext = {
  chain: Chain;
  swapKitState: ReturnType<typeof useSwapKit>;
  walletsConfig: ReturnType<typeof useWalletsConfig>;
};

export type MoreActionRow = { title: string; sub?: string };

export type MoreActionScreenProps = {
  chain: Chain;
  balances: BalanceDetails[];
  onBack: () => void;
  onExit: () => void;
};

export type MoreAction = {
  id: string;
  group: string;
  getRow: (context: MoreActionContext) => MoreActionRow | null;
  Screen: (props: MoreActionScreenProps) => ReactNode;
};
