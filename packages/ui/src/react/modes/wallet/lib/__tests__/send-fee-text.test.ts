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

describe("getSendFeeStatusText", () => {
  test("shows a known fee in USD, falling back to the token amount", () => {
    expect(getSendFeeStatusText(eth("0.0001"), "$0.42", false)).toBe("$0.42");
    expect(getSendFeeStatusText(eth("0.0001"), null, false)).toBe("0.0001 ETH");
  });

  test("treats a failed or zero estimate as calculated when sending", () => {
    expect(getSendFeeStatusText(null, null, false)).toBe("Calculated when sending");
    expect(getSendFeeStatusText(eth("0"), "$0.00", false)).toBe("Calculated when sending");
  });

  test("shows a zero Tron or Hyperliquid estimate as free", () => {
    expect(getSendFeeStatusText(hype("0"), "$0.00", false)).toBe("Free");
    expect(getSendFeeStatusText(trx("0"), "$0.00", false)).toBe("Free");
    expect(getSendFeeTokenText(trx("0"))).toBe("Free");
    expect(getKnownSendFeeText(trx("0"), "$0.00", false)).toBeNull();
  });

  test("marks a fee that was never estimated", () => {
    expect(getSendFeeStatusText(undefined, null, false)).toBe("—");
  });

  test("reports a pending estimate even when an older fee is still known", () => {
    expect(getSendFeeStatusText(eth("0.0001"), "$0.42", true)).toBe("Estimating…");
    expect(getSendFeeStatusText(undefined, null, true)).toBe("Estimating…");
  });
});

describe("getSendFeeTokenText", () => {
  test("shows the token amount of a known fee and the pending state otherwise", () => {
    expect(getSendFeeTokenText(eth("0.0001"))).toBe("0.0001 ETH");
    expect(getSendFeeTokenText(null)).toBe("Calculated when sending");
    expect(getSendFeeTokenText(undefined)).toBe("—");
  });
});

describe("getKnownSendFeeText", () => {
  test("returns a known fee in USD or token amount, and null while unknown or estimating", () => {
    expect(getKnownSendFeeText(eth("0.0001"), "$0.42", false)).toBe("$0.42");
    expect(getKnownSendFeeText(eth("0.0001"), null, false)).toBe("0.0001 ETH");
    expect(getKnownSendFeeText(eth("0.0001"), "$0.42", true)).toBeNull();
    expect(getKnownSendFeeText(null, null, false)).toBeNull();
  });
});

describe("getSendFeeDetail", () => {
  const detail = { fee: eth("0.0001"), isApproximate: false, priority: "Fast", usd: "$0.42" };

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
    expect(getSendFeeStatusText(fee, "$0.42", false, true)).toBe("≈ $0.42");
    expect(getKnownSendFeeText(fee, null, false, true)).toBe("≈ 0.0001 ETH");
    expect(getSendFeeTokenText(fee, true)).toBe("≈ 0.0001 ETH");
    expect(getSendFeeDetail({ fee, isApproximate: true, usd: "$0.42" })).toBe("$0.42 · Your wallet sets the final fee");
    expect(getSendFeeStatusText(null, null, false, true)).toBe("Calculated when sending");
    expect(getSendFeeDetail({ fee: null, isApproximate: true, usd: null })).toBeUndefined();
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
