import { aleoAddressFromSeed, formatAleo, publicBalance } from "../src/aleo";
import { requireApi } from "../src/env";
import { expect, test } from "../src/keystore-fixtures";
import { SendForm } from "../src/send";

const FEE = 5_000n;

test("the network accepts a send of the whole balance minus the 0.005 ALEO fee", async ({ widget }) => {
  await requireApi();
  const address = await aleoAddressFromSeed();
  const before = await publicBalance(address);

  await widget.open({
    chains: ["ALEO"],
    inputAsset: "ALEO.ALEO",
    modes: ["swap", "wallet"],
    outputAsset: "ALEO.ALEO",
    wallets: ["KEYSTORE"],
  });
  await widget.connect("Aleo");
  const send = new SendForm(widget);
  expect(await send.open("Aleo")).toBe(address);
  // The widget rounds long balances, so compare them as numbers
  const [, shown = ""] = /Available ([\d.,]+) ALEO/.exec((await send.screen.textContent()) ?? "") ?? [];
  const real = Number(formatAleo(before));
  expect(Math.abs(Number(shown.replaceAll(",", "")) - real), "the widget shows the network's balance").toBeLessThan(
    real / 1_000,
  );

  // To itself, so a run only costs the network fee
  await send.fill({ amount: formatAleo(before - FEE), recipient: address });
  widget.page.on("response", async (response) => {
    if (response.url().includes("/transaction/broadcast") && response.ok())
      test.info().annotations.push({ description: (await response.text()).replaceAll('"', ""), type: "transaction" });
  });
  await test.step("prove and broadcast", () => send.confirm());

  await expect.poll(() => publicBalance(address), { intervals: [5_000], timeout: 5 * 60_000 }).toBeLessThan(before);
  const charged = before - (await publicBalance(address));
  test.info().annotations.push({ description: `${formatAleo(charged)} ALEO`, type: "fee charged" });
  expect(charged, "the real fee fits in the estimate").toBeLessThanOrEqual(FEE);
});
