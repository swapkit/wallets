import type { WidgetFeatureMode, WidgetMode, WidgetPanelMode } from "../types";
import { isExperimentalMode } from "./experimental-modes";

export const WIDGET_PANEL_MODES: ReadonlyArray<WidgetPanelMode> = ["swap", "limit"];
export const WIDGET_FEATURE_MODES: ReadonlyArray<WidgetFeatureMode> = ["wallet"];
export const WIDGET_MODES: ReadonlyArray<WidgetMode> = [...WIDGET_PANEL_MODES, ...WIDGET_FEATURE_MODES];
export const DEFAULT_WIDGET_MODES: readonly [WidgetPanelMode, ...WidgetPanelMode[]] = ["swap"];

export const WIDGET_MODE_LABELS: Record<WidgetMode, string> = { limit: "Limit", swap: "Swap", wallet: "Wallet" };

export type ResolvedWidgetModes = {
  panelModes: [WidgetPanelMode, ...WidgetPanelMode[]];
  featureModes: WidgetFeatureMode[];
};

function isWidgetMode(value: unknown): value is WidgetMode {
  return WIDGET_MODES.includes(value as WidgetMode);
}

export function isPanelMode(mode: WidgetMode): mode is WidgetPanelMode {
  return WIDGET_PANEL_MODES.includes(mode as WidgetPanelMode);
}

export function resolveWidgetModes({
  modes,
  isDev,
}: {
  modes?: ReadonlyArray<string> | null;
  isDev: boolean;
}): ResolvedWidgetModes {
  const panelModes: WidgetPanelMode[] = [];
  const featureModes: WidgetFeatureMode[] = [];
  for (const mode of modes ?? DEFAULT_WIDGET_MODES) {
    if (!isWidgetMode(mode) || (!isDev && isExperimentalMode(mode))) continue;
    if (isPanelMode(mode)) {
      if (!panelModes.includes(mode)) panelModes.push(mode);
    } else if (!featureModes.includes(mode)) {
      featureModes.push(mode);
    }
  }
  const [first, ...rest] = panelModes;
  return { featureModes, panelModes: first ? [first, ...rest] : [...DEFAULT_WIDGET_MODES] };
}
