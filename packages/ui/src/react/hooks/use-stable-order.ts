import type { AssetValue } from "@swapkit/helpers";
import { useEffect, useMemo, useRef } from "react";
import { verifiedTokenKey } from "../lib/verified-tokens";

const MAX_ROWS = 100;

// The full token lists can bring a token already shown with its ticker in another case
const rowKey = (asset: AssetValue) => `${asset.ticker.toLowerCase()}|${verifiedTokenKey(asset.toString())}`;

/** Splits the list into balances and the rest. Rows on screen keep their place and group until `view` changes. */
export function useStableOrder({ assets, isShown, view }: { assets: AssetValue[]; isShown: boolean; view: string }) {
  const shown = useRef({ held: [] as string[], rest: [] as string[], view: "" });

  const rows = useMemo(() => {
    const byKey = new Map<string, AssetValue>();
    for (const asset of assets) {
      const key = rowKey(asset);
      // The list comes sorted, so of two spellings of a token the first is the one with a balance
      if (!byKey.has(key)) byKey.set(key, asset);
    }
    const unique = [...byKey.values()];
    // Only the rest is capped, a balance is always listed
    const held = unique.filter((asset) => asset.getValue("number") > 0);
    const rest = unique.filter((asset) => !(asset.getValue("number") > 0)).slice(0, MAX_ROWS);

    const onScreen = new Set([...shown.current.held, ...shown.current.rest]);
    if (shown.current.view !== view || onScreen.size === 0) return { held, rest };

    const keep = (keys: string[]) => keys.flatMap((key) => byKey.get(key) ?? []);
    // Late tokens go below, past the cap if needed, so none that ranks among the first is hidden
    const late = [...held, ...rest].filter((asset) => !onScreen.has(rowKey(asset)));
    return { held: keep(shown.current.held), rest: [...keep(shown.current.rest), ...late] };
  }, [assets, view]);

  useEffect(() => {
    if (!isShown) return;
    shown.current = { held: rows.held.map(rowKey), rest: rows.rest.map(rowKey), view };
  }, [isShown, rows, view]);

  return rows;
}
