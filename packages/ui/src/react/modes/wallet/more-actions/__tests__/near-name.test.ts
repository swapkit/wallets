import { describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import { nearNameAction } from "../near-name";
import type { MoreActionContext } from "../types";

const context = ({ chain = Chain.Near, connected = true, register = true } = {}) =>
  ({
    chain,
    swapKitState: {
      checkIfChainConnected: (target: Chain) => connected && target === Chain.Near,
      swapKit: { near: { nearNames: register ? { register: () => Promise.resolve("hash") } : {} } },
    },
  }) as unknown as MoreActionContext;

describe("nearNameAction.getRow", () => {
  test("shows only on NEAR with a connected NEAR wallet and the SDK method", () => {
    expect(nearNameAction.getRow(context())).toMatchObject({ title: "Register .near name" });
    expect(nearNameAction.getRow(context({ chain: Chain.Ethereum }))).toBeNull();
    expect(nearNameAction.getRow(context({ connected: false }))).toBeNull();
    expect(nearNameAction.getRow(context({ register: false }))).toBeNull();
  });
});
