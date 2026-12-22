import { aleoAddressFromSeed, formatAleo, publicBalance, reportBroadcasts, shield, unshield } from "../src/aleo";
import { requireApi } from "../src/env";
import { expect, test } from "../src/keystore-fixtures";

const SHIELDED = 500_000n;
// 0.01 ALEO kept as the fee record and 0.01 burned by the split that creates it
const COST = 20_000n;

test("unshields 0.5 ALEO for a cost of 0.02", async ({ widget }) => {
  // Two proofs in the browser, about 17 minutes on 4 cores
  test.setTimeout(60 * 60_000);
  await requireApi();
  const address = await aleoAddressFromSeed();
  // A failed run leaves its 0.5 ALEO shielded; passing that transaction id uses it instead of shielding more
  const delivery =
    process.env.E2E_ALEO_DELIVERY ?? (await test.step("receive 0.5 ALEO as a private record", () => shield(SHIELDED)));
  const before = await publicBalance(address);

  // What the swap tracker stores when a delivery arrives shielded
  await widget.page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    [`sk-aleo-shielded-${address}`, JSON.stringify([delivery])] as const,
  );
  await widget.open({
    chains: ["ALEO"],
    inputAsset: "ALEO.ALEO",
    modes: ["swap", "wallet"],
    outputAsset: "ALEO.ALEO",
    wallets: ["KEYSTORE"],
  });
  reportBroadcasts(widget);
  await widget.connect("Aleo");
  const promised = await test.step("split, prove and broadcast", () => unshield(widget));
  expect(promised).toBe(`Unshield ${formatAleo(SHIELDED - COST)} ALEO`);

  await expect.poll(() => publicBalance(address), { timeout: 120_000 }).toBe(before + SHIELDED - COST);
});
