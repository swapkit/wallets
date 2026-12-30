import { expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import { getSendFailure } from "../../modes/wallet/lib/send-errors";
import { assertSenderUnchanged, SenderChangedError } from "../sender-change";

const check = (address: string, chain: Chain, reviewedSender: string, isReplaced = false) => {
  const swapKit = { getAddress: () => address };
  const activeClient = isReplaced ? { getAddress: () => address } : swapKit;
  return () => assertSenderUnchanged({ activeClient, chain, reviewedSender, swapKit });
};

test("refuses to sign when the account changed after the review, and says nothing was sent", () => {
  expect(check("alice.near", Chain.Near, "alice.near")).not.toThrow();
  expect(check("alice.near", Chain.Near, "a".repeat(64))).toThrow(SenderChangedError);
  expect(check("0xABCD", Chain.Ethereum, "0xabcd")).not.toThrow();
  expect(check("0xABCD", Chain.Solana, "0xabcd")).toThrow(SenderChangedError);
  expect(getSendFailure(new SenderChangedError()).header).toBe("Not sent");
});

test("refuses to sign with a client that was replaced after the review", () => {
  expect(check("alice.near", Chain.Near, "alice.near", true)).toThrow(SenderChangedError);
});
