import { expect, test } from "bun:test";

import "../../__tests__/setup-dom";

import { AssetValue } from "@swapkit/helpers";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { useStableOrder } from "../use-stable-order";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BTC = AssetValue.from({ asset: "BTC.BTC" });
const ETH = AssetValue.from({ asset: "ETH.ETH" });
const SOL = AssetValue.from({ asset: "SOL.SOL" });

test("rows on screen keep their place, late ones go after them, and another view starts over", async () => {
  let order: string[] = [];
  function Probe(props: Parameters<typeof useStableOrder>[0]) {
    order = useStableOrder(props).map((asset) => asset.ticker);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const show = async (assets: AssetValue[], view: string, isShown = true) => {
    await act(async () => root.render(<Probe assets={assets} isShown={isShown} view={view} />));
    return order;
  };

  await show([ETH, BTC], "all", false);
  expect(await show([BTC, ETH], "all")).toEqual(["BTC", "ETH"]);
  expect(await show([SOL, ETH, BTC], "all")).toEqual(["BTC", "ETH", "SOL"]);
  expect(await show([SOL, ETH, BTC], "rwa")).toEqual(["SOL", "ETH", "BTC"]);
  await act(async () => root.unmount());
});
