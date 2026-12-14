import { describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import {
  canSendOnChain,
  getRecipientState,
  getSendBlocker,
  getSendFieldIssueText,
  readSendFields,
} from "../send-validation";

const eth = (value: string) => AssetValue.from({ chain: Chain.Ethereum, value });
const usdt = (value: string) =>
  AssetValue.from({ asset: "ETH.USDT-0XDAC17F958D2EE523A2206206994597C13D831EC7", value });

const blocker = (overrides: Partial<Parameters<typeof getSendBlocker>[0]>) =>
  getSendBlocker({
    amount: eth("0.5"),
    balance: eth("1"),
    fee: eth("0.01"),
    gasBalance: eth("1"),
    isAddressValid: true,
    recipient: "0xrecipient",
    ...overrides,
  });

describe("getSendBlocker", () => {
  test("lets a valid native send through", () => {
    expect(blocker({})).toBeNull();
  });

  test("blocks an amount above the balance", () => {
    expect(blocker({ amount: eth("2") })?.kind).toBe("insufficientBalance");
  });

  test("blocks a native send that leaves nothing for the fee", () => {
    expect(blocker({ amount: eth("1") })?.kind).toBe("insufficientFee");
  });

  test("blocks a token send when the gas balance can't pay the fee", () => {
    const result = blocker({ amount: usdt("5"), balance: usdt("10"), gasBalance: eth("0.001") });
    expect(result?.kind).toBe("insufficientFee");
  });

  test("lets a native sweep of the whole balance through, since the fee comes out of it", () => {
    expect(blocker({ amount: eth("1"), isSweep: true })).toBeNull();
  });

  test("blocks a native sweep when the fee eats the whole balance", () => {
    expect(blocker({ amount: eth("0.01"), balance: eth("0.01"), isSweep: true })?.kind).toBe("insufficientFee");
  });

  test("still needs gas for a token sweep", () => {
    const result = blocker({ amount: usdt("10"), balance: usdt("10"), gasBalance: eth("0.001"), isSweep: true });
    expect(result?.kind).toBe("insufficientFee");
  });

  test("doesn't block on fee when the SDK can't estimate it", () => {
    expect(blocker({ amount: eth("1"), fee: eth("0") })).toBeNull();
  });

  test("holds review while the fee for the current inputs is still being estimated", () => {
    expect(blocker({ isEstimatingFee: true })?.kind).toBe("estimatingFee");
  });

  test("still reports a missing address or amount ahead of a pending fee estimate", () => {
    expect(blocker({ isEstimatingFee: true, recipient: "" })?.kind).toBe("noAddress");
    expect(blocker({ amount: null, isEstimatingFee: true })?.kind).toBe("noAmount");
    expect(blocker({ isAddressValid: null, isEstimatingFee: true })?.kind).toBe("checkingAddress");
  });

  test("lets the send continue once an estimate settles without a fee", () => {
    expect(blocker({ fee: null, isEstimatingFee: false })).toBeNull();
  });

  test("blocks the send when the selected asset is no longer in the balances, ahead of anything else", () => {
    expect(blocker({ balance: null })?.kind).toBe("assetUnavailable");
    expect(blocker({ amount: null, balance: null, isAddressValid: false })?.kind).toBe("assetUnavailable");
  });

  test("reports an invalid address before any amount problem", () => {
    expect(blocker({ amount: null, isAddressValid: false })?.kind).toBe("invalidAddress");
  });

  test("blocks an invalid destination tag or memo before any amount problem", () => {
    expect(blocker({ amount: null, destinationTagIssue: "invalidTag" })?.kind).toBe("invalidDestinationTag");
    expect(blocker({ amount: null, memoIssue: "textTooLong" })?.kind).toBe("invalidMemo");
  });
});

describe("getSendFieldIssueText", () => {
  test("explains a destination tag or memo problem and nothing else", () => {
    expect(getSendFieldIssueText({ destinationTagIssue: "invalidTag", memoIssue: null })).toBe(
      "A destination tag is a whole number from 0 to 4294967295.",
    );
    expect(getSendFieldIssueText({ destinationTagIssue: null, memoIssue: "textTooLong" })).toBe(
      "A text memo can be at most 28 bytes. Shorten it or choose another memo type.",
    );
    expect(getSendFieldIssueText({ destinationTagIssue: null, memoIssue: null })).toBeNull();
  });
});

describe("getRecipientState", () => {
  test("maps the address and its validation to a display state", () => {
    expect(getRecipientState("", null)).toBe("empty");
    expect(getRecipientState("cosmos1abc", null)).toBe("checking");
    expect(getRecipientState("cosmos1abc", true)).toBe("valid");
    expect(getRecipientState("nope", false)).toBe("invalid");
  });
});

describe("readSendFields", () => {
  const recipient = "rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe";
  const ripple = (destinationTagInput: string) =>
    readSendFields({ chain: Chain.Ripple, destinationTagInput, memo: "", recipient });

  test("sends the digits the user typed, including 0", () => {
    expect(ripple("0").destinationTag).toBe(0);
    expect(ripple(" 12345 ").destinationTag).toBe(12345);
    expect(ripple("")).toMatchObject({ destinationTag: undefined, destinationTagIssue: null });
  });

  test.each(["1e3", "0x10", "1.5", "-1", "4294967296"])("never turns %p into another number", (input) => {
    expect(ripple(input)).toMatchObject({ destinationTag: undefined, destinationTagIssue: "invalidTag" });
  });

  test("checks a Stellar memo against its type", () => {
    const stellar = (memo: string) =>
      readSendFields({ chain: Chain.Stellar, destinationTagInput: "", memo, memoType: "text", recipient: "" });

    expect(stellar("a".repeat(29)).memoIssue).toBe("textTooLong");
    expect(stellar("  ")).toMatchObject({ memoIssue: null, memoType: undefined });
  });
});

describe("canSendOnChain", () => {
  test("keeps Send off for Pearl, which can only swap", () => {
    expect(canSendOnChain(Chain.Pearl)).toBe(false);
    expect(canSendOnChain(Chain.Bitcoin)).toBe(true);
  });
});
