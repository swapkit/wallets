import { afterEach, beforeEach, expect, test } from "bun:test";

import "../../__tests__/setup-dom";

import { AssetValue } from "@swapkit/helpers";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useStableOrder } from "../use-stable-order";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const token = (asset: string, value = 0) => AssetValue.from({ asset, value });
const BTC = token("BTC.BTC");
const ETH = token("ETH.ETH");
const SOL = token("SOL.SOL");
const CBBTC = "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf";
const many = (count: number) =>
  Array.from({ length: count }, (_, index) => token(`ETH.T${index}-0x${index.toString(16).padStart(40, "0")}`));

let rows: ReturnType<typeof useStableOrder>;
let root: Root;

function Probe(props: Parameters<typeof useStableOrder>[0]) {
  rows = useStableOrder(props);
  return null;
}

async function show(assets: AssetValue[], { isShown = true, view = "all" } = {}) {
  await act(async () => root.render(<Probe assets={assets} isShown={isShown} view={view} />));
  const tickers = (group: AssetValue[]) => group.map((asset) => asset.ticker);
  return { held: tickers(rows.held), rest: tickers(rows.rest) };
}

beforeEach(() => {
  root = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => root.unmount());
});

test("rows on screen keep their place, late ones go after them, and another view starts over", async () => {
  await show([ETH, BTC], { isShown: false });
  expect((await show([BTC, ETH])).rest).toEqual(["BTC", "ETH"]);
  expect((await show([SOL, ETH, BTC])).rest).toEqual(["BTC", "ETH", "SOL"]);
  expect((await show([SOL, ETH, BTC], { view: "rwa" })).rest).toEqual(["SOL", "ETH", "BTC"]);
});

test("a late balance shows its amount without moving the token to the balances", async () => {
  await show([token("BTC.BTC", 1), ETH, SOL]);
  expect(await show([token("SOL.SOL", 5), token("BTC.BTC", 1), ETH])).toEqual({ held: ["BTC"], rest: ["ETH", "SOL"] });
  expect(rows.rest[1]?.getValue("number")).toBe(5);
  expect(await show([token("SOL.SOL", 5), BTC, ETH])).toEqual({ held: ["BTC"], rest: ["ETH", "SOL"] });
  expect((await show([token("SOL.SOL", 5), ETH], { view: "rwa" })).held).toEqual(["SOL"]);
});

test("a token that comes back with its ticker in another case keeps its place", async () => {
  await show([token(`BASE.CBBTC-${CBBTC}`), ETH]);
  expect((await show([ETH, token(`BASE.cbBTC-${CBBTC}`)])).rest).toEqual(["cbBTC", "ETH"]);
});

test("a token listed with two spellings shows once, with its balance", async () => {
  const mint = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
  const spellings = [token(`SOL.Bonk-${mint}`, 5), token(`SOL.BONK-${mint}`)];
  expect(await show(spellings)).toEqual({ held: ["Bonk"], rest: [] });
  expect(await show([...spellings].reverse(), { view: "rwa" })).toEqual({ held: ["Bonk"], rest: [] });
});

test("a late token that ranks among the first 100 is listed even when 100 rows are already shown", async () => {
  const known = many(150);
  expect((await show(known)).rest).toHaveLength(100);
  const { rest } = await show([SOL, ...known]);
  expect(rest).toHaveLength(101);
  expect(rest.at(-1)).toBe("SOL");
});
