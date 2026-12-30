import { describe, expect, test } from "bun:test";
import { isBroadcast } from "../chains/zcash";
import { readReview } from "../wallets/ledger-review";

describe("isBroadcast", () => {
  const signed = "050000800a27a7269230e142";

  test.each([
    ["the body has a transaction", { body: JSON.stringify({ data: signed }), url: "https://node.example/v1" }, true],
    ["the address has it", { url: `https://node.example/v1/${signed}` }, true],
    ["the path sends", { body: "", url: "https://blockbook.example/api/v2/sendtx/" }, true],
    ["it only asks for a route", { body: '{"sellAsset":"ZEC.ZEC"}', url: "https://api.swapkit.dev/v3/swap" }, false],
  ])("%s", (_, request, expected) => {
    expect(isBroadcast(request)).toBe(expected);
  });
});

describe("readReview", () => {
  const review = [
    "Review transaction to  send ZEC",
    "Output #1 amount 0.05000000 ZEC",
    "Output #1 address t1e4VDhQ396dRdx5 Mvkdz2EBNdtKKpzGB MR",
    "Output #2 amount 0.51905000 ZEC",
    "Output #2 address t1LBsxhHpmugntmxB VBNh6MSvq2CmUE6g 9X",
    "Fees 0.00095000 ZEC",
    "Sign transaction",
  ];

  test("reads every output and the fee", () => {
    expect(readReview(review)).toEqual({
      fee: 95_000n,
      outputs: [
        { address: "t1e4VDhQ396dRdx5Mvkdz2EBNdtKKpzGBMR", amount: 5_000_000n },
        { address: "t1LBsxhHpmugntmxBVBNh6MSvq2CmUE6g9X", amount: 51_905_000n },
      ],
    });
  });

  test("refuses a review without a fee", () => {
    expect(() => readReview(review.filter((screen) => !screen.startsWith("Fees")))).toThrow("Unknown Ledger review");
  });
});
