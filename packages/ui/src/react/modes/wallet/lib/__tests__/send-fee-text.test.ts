import { describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import {
  getKnownSendFeeText,
  getSendFeeDetail,
  getSendFeeStatusText,
  getSendFeeTokenText,
  getUnestimatedFeeWarning,
  withFeePriority,
} from "../send-fee-text";

const eth = (value: string) => AssetValue.from({ chain: Chain.Ethereum, value });
const trx = (value: string) => AssetValue.from({ chain: Chain.Tron, value });
const hype = (value: string) => AssetValue.from({ chain: Chain.Hype, value });
const usdt = (value: string) =>
  AssetValue.from({ asset: "ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7", decimal: 6, value });

const sendFee = (values: Partial<Parameters<typeof getSendFeeStatusText>[0]>) => ({
  fee: undefined,
  isApproximate: false,
  isEstimating: false,
  usd: null,
  ...values,
});

describe("getSendFeeStatusText", () => {
  test("shows a known fee in USD, falling back to the token amount", () => {
    expect(getSendFeeStatusText(sendFee({ fee: eth("0.0001"), usd: "$0.42" }))).toBe("$0.42");
    expect(getSendFeeStatusText(sendFee({ fee: eth("0.0001") }))).toBe("0.0001 ETH");
  });

  test("treats a failed or zero estimate as calculated when sending", () => {
    expect(getSendFeeStatusText(sendFee({ fee: null }))).toBe("Calculated when sending");
    expect(getSendFeeStatusText(sendFee({ fee: eth("0"), usd: "$0.00" }))).toBe("Calculated when sending");
  });

  test("shows a zero Tron or Hyperliquid estimate as free", () => {
    expect(getSendFeeStatusText(sendFee({ fee: hype("0"), usd: "$0.00" }))).toBe("Free");
    expect(getSendFeeStatusText(sendFee({ fee: trx("0"), usd: "$0.00" }))).toBe("Free");
    expect(getSendFeeTokenText(trx("0"), false)).toBe("Free");
    expect(getKnownSendFeeText(sendFee({ fee: trx("0"), usd: "$0.00" }))).toBeNull();
  });

  test("marks a fee that was never estimated", () => {
    expect(getSendFeeStatusText(sendFee({ fee: undefined }))).toBe("—");
  });

  test("reports a pending estimate even when an older fee is still known", () => {
    expect(getSendFeeStatusText(sendFee({ fee: eth("0.0001"), isEstimating: true, usd: "$0.42" }))).toBe("Estimating…");
    expect(getSendFeeStatusText(sendFee({ fee: undefined, isEstimating: true }))).toBe("Estimating…");
  });
});

describe("getSendFeeTokenText", () => {
  test("shows the token amount of a known fee and the pending state otherwise", () => {
    expect(getSendFeeTokenText(eth("0.0001"), false)).toBe("0.0001 ETH");
    expect(getSendFeeTokenText(null, false)).toBe("Calculated when sending");
    expect(getSendFeeTokenText(undefined, false)).toBe("—");
  });
});

describe("getKnownSendFeeText", () => {
  test("returns a known fee in USD or token amount, and null while unknown or estimating", () => {
    expect(getKnownSendFeeText(sendFee({ fee: eth("0.0001"), usd: "$0.42" }))).toBe("$0.42");
    expect(getKnownSendFeeText(sendFee({ fee: eth("0.0001") }))).toBe("0.0001 ETH");
    expect(getKnownSendFeeText(sendFee({ fee: eth("0.0001"), isEstimating: true, usd: "$0.42" }))).toBeNull();
    expect(getKnownSendFeeText(sendFee({ fee: null }))).toBeNull();
  });
});

describe("getSendFeeDetail", () => {
  const detail = { ...sendFee({ fee: eth("0.0001"), usd: "$0.42" }), priority: "Fast" };

  test("joins the priority with the USD value of a known fee", () => {
    expect(getSendFeeDetail(detail)).toBe("Fast · $0.42");
    expect(getSendFeeDetail({ ...detail, usd: null })).toBe("Fast");
    expect(getSendFeeDetail({ ...detail, fee: null })).toBe("Fast");
    expect(getSendFeeDetail({ ...detail, fee: null, priority: undefined })).toBeUndefined();
  });
});

describe("a fee the wallet sets", () => {
  test("is approximate everywhere once known, and keeps the usual text while it is not", () => {
    const fee = eth("0.0001");
    expect(getSendFeeStatusText(sendFee({ fee, isApproximate: true, usd: "$0.42" }))).toBe("≈ $0.42");
    expect(getKnownSendFeeText(sendFee({ fee, isApproximate: true }))).toBe("≈ 0.0001 ETH");
    expect(getSendFeeTokenText(fee, true)).toBe("≈ 0.0001 ETH");
    expect(getSendFeeDetail(sendFee({ fee, isApproximate: true, usd: "$0.42" }))).toBe(
      "$0.42 · Your wallet sets the final fee",
    );
    expect(getSendFeeStatusText(sendFee({ fee: null, isApproximate: true }))).toBe("Calculated when sending");
    expect(getSendFeeDetail(sendFee({ fee: null, isApproximate: true }))).toBeUndefined();
  });
});

describe("withFeePriority", () => {
  test("prefixes the priority label when there is one", () => {
    expect(withFeePriority("Fast", "$0.42")).toBe("Fast · $0.42");
    expect(withFeePriority(undefined, "$0.42")).toBe("$0.42");
  });
});

describe("getUnestimatedFeeWarning", () => {
  const warn = (params: Partial<Parameters<typeof getUnestimatedFeeWarning>[0]>) =>
    getUnestimatedFeeWarning({
      amount: usdt("5"),
      balance: usdt("10"),
      fee: null,
      gasTicker: "ETH",
      isEstimating: false,
      ...params,
    });

  test("warns when a token send's fee estimate failed", () => {
    expect(warn({})).toBe("We couldn’t estimate the network fee. Make sure you have enough ETH to pay it.");
  });

  test("warns on a zero estimate from a chain that is not free, but not on a free one", () => {
    expect(warn({ fee: eth("0") })).toBe(
      "We couldn’t estimate the network fee. Make sure you have enough ETH to pay it.",
    );
    expect(warn({ fee: trx("0") })).toBeNull();
    expect(warn({ fee: hype("0") })).toBeNull();
  });

  test("stays quiet for gas-asset sends, pending or known estimates, and empty amounts", () => {
    expect(warn({ amount: eth("1"), balance: eth("2") })).toBeNull();
    expect(warn({ isEstimating: true })).toBeNull();
    expect(warn({ fee: undefined })).toBeNull();
    expect(warn({ fee: eth("0.001") })).toBeNull();
    expect(warn({ amount: null })).toBeNull();
  });
});
