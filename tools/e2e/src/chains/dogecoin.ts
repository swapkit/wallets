import type { Widget } from "../ui/widget";

// Replaces the live estimate the widget reads, in sat/byte
export async function suggestFeeRate({ page }: Widget, rate: number) {
  await page.route(/bitgo\.com\/api\/v2\/doge\/tx\/fee/, (route) =>
    route.fulfill({ json: { feePerKb: rate * 1_000 } }),
  );
}

// One coin of a fixed value, so a send can be estimated without holding funds
export async function fakeCoin({ page }: Widget, value: number) {
  const coin = { index: 0, is_spent: false, script_hex: "", transaction_hash: "0".repeat(64), value };
  await page.route(/\/dogecoin\/outputs\?/, (route) =>
    route.fulfill({ json: { context: { code: 200 }, data: [coin] } }),
  );
}
