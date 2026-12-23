import { expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import { getSendFailure } from "../../modes/wallet/lib/send-errors";
import { assertSenderUnchanged, SenderChangedError } from "../sender-change";

test("refuses to sign when the account changed after the review, and says nothing was sent", () => {
  const swapKit = { getAddress: () => "alice.near" };

  expect(() => assertSenderUnchanged(swapKit, Chain.Near, "alice.near")).not.toThrow();
  expect(() => assertSenderUnchanged(swapKit, Chain.Near, "a".repeat(64))).toThrow(SenderChangedError);
  const evmWallet = { getAddress: () => "0xABCD" };
  expect(() => assertSenderUnchanged(evmWallet, Chain.Ethereum, "0xabcd")).not.toThrow();
  expect(() => assertSenderUnchanged(evmWallet, Chain.Solana, "0xabcd")).toThrow(SenderChangedError);
  expect(getSendFailure(new SenderChangedError()).header).toBe("Not sent");
});
