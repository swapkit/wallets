import type { AssetValue } from "@swapkit/helpers";
import { useEffect, useMemo, useRef } from "react";

/** Keeps rows already on screen in place until `view` changes. New ones go after them. */
export function useStableOrder({ assets, isShown, view }: { assets: AssetValue[]; isShown: boolean; view: string }) {
  const shown = useRef({ positions: new Map<string, number>(), view: "" });

  const ordered = useMemo(() => {
    const { positions, view: shownView } = shown.current;
    if (shownView !== view) return assets;
    const position = (asset: AssetValue) => positions.get(asset.toString()) ?? positions.size;
    return [...assets].sort((a, b) => position(a) - position(b));
  }, [assets, view]);

  useEffect(() => {
    if (!isShown) return;
    shown.current = { positions: new Map(ordered.map((asset, index) => [asset.toString(), index])), view };
  }, [isShown, ordered, view]);

  return ordered;
}
