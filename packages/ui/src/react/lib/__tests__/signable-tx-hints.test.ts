import { expect, test } from "bun:test";
import { Chain, WalletOption } from "@swapkit/helpers";
import { getSignableTxHints } from "../signable-tx-hints";

test("limits the routes only when a Ledger sells ZEC", () => {
  expect(getSignableTxHints(Chain.Zcash, WalletOption.LEDGER)).toEqual(["simpleTransfer"]);
  expect(getSignableTxHints(Chain.Zcash, WalletOption.TREZOR)).toBeUndefined();
  expect(getSignableTxHints(Chain.Bitcoin, WalletOption.LEDGER)).toBeUndefined();
  expect(getSignableTxHints(Chain.Zcash, undefined)).toBeUndefined();
});
