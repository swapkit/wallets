import { createContext, type ReactNode, useContext, useMemo } from "react";
import { getThemeTokenStyleProps, type SwapKitThemeTokens } from "./config";

// Portaled content (dialogs, sheets, tooltips) renders outside the widget root and needs the theme re-applied
export const ThemeStyleContext = createContext<React.CSSProperties | undefined>(undefined);

export function useThemeStyle() {
  return useContext(ThemeStyleContext);
}

/** Applies theme tokens to the dialogs, sheets, tooltips and toasts rendered beneath it */
export function SwapKitThemeProvider({ children, theme }: { children: ReactNode; theme?: SwapKitThemeTokens }) {
  const themeStyle = useMemo(() => getThemeTokenStyleProps(theme), [theme]);

  return <ThemeStyleContext.Provider value={themeStyle}>{children}</ThemeStyleContext.Provider>;
}
