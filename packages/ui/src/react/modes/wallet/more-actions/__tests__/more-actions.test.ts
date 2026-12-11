import { describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";

import { getAvailableMoreActions, type MoreAction, type MoreActionContext } from "..";

const action = (id: string, available: (chain: Chain) => boolean): MoreAction => ({
  getRow: ({ chain }) => (available(chain) ? { title: id } : null),
  group: "Group",
  id,
  Screen: () => null,
});

const context = (chain: Chain) => ({ chain }) as MoreActionContext;

describe("getAvailableMoreActions", () => {
  test("keeps only the actions available on the chain, in registry order", () => {
    const actions = [
      action("bitcoin-only", (chain) => chain === Chain.Bitcoin),
      action("everywhere", () => true),
      action("nowhere", () => false),
    ];

    expect(getAvailableMoreActions(context(Chain.Bitcoin), actions).map(({ action }) => action.id)).toEqual([
      "bitcoin-only",
      "everywhere",
    ]);
    expect(getAvailableMoreActions(context(Chain.Ethereum), actions).map(({ action }) => action.id)).toEqual([
      "everywhere",
    ]);
    expect(getAvailableMoreActions(context(Chain.Ethereum), [action("nowhere", () => false)])).toEqual([]);
  });
});
