import { createContext, useContext } from "react";
import { DEFAULT_WIDGET_MODES } from "../lib/widget-modes";
import type { WidgetPanelMode } from "../types";

export type LimitFormPair = { buyAsset: string; sellAsset: string };

type WidgetModesContextValue = {
  modes: ReadonlyArray<WidgetPanelMode>;
  walletEnabled: boolean;
  openLimitForm: (pair: LimitFormPair) => void;
};

export const WidgetModesContext = createContext<WidgetModesContextValue>({
  modes: DEFAULT_WIDGET_MODES,
  openLimitForm: () => {},
  walletEnabled: false,
});

export function useWidgetModes() {
  return useContext(WidgetModesContext).modes;
}

export function useWalletModeEnabled() {
  return useContext(WidgetModesContext).walletEnabled;
}

export function useOpenLimitForm() {
  return useContext(WidgetModesContext).openLimitForm;
}
