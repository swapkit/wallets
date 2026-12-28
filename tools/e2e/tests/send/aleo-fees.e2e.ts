import { expect, test } from "../../src/fixtures";
import { needsUnreleased } from "../../src/known-issues";
import { fakeBalances, SendForm } from "../../src/ui/send";

test.beforeEach(() => needsUnreleased("sdk PR 554"));

// sdk PR 554: Aleo fees went from 1 ALEO (native) and 2 ALEO (token) to 0.005 and 0.006 ALEO.
// Balances are served by the test so a wallet holding less than 1 ALEO can be checked without funds; nothing is broadcast.
const ALEO = { decimal: 6, identifier: "ALEO.ALEO" };
const USDCX = { decimal: 6, identifier: "ALEO.USDCX-usdcx_stablecoin.aleo" };

test.use({ walletName: "new-keystore" });

test.beforeEach(async ({ widget }) => {
  await widget.openWalletMode(["ALEO"]);
});

test("a wallet with 0.5 ALEO can send all of it but the 0.005 ALEO fee", async ({ widget }) => {
  await fakeBalances(widget, "ALEO", [{ ...ALEO, value: "0.5" }]);
  await widget.connect("Aleo");
  const send = new SendForm(widget);
  const self = await send.open("Aleo");

  await send.fill({ amount: "0.495", recipient: self });
  await expect(await send.settledButton()).toHaveText("Review");
  expect(await send.reviewedFee()).toBe("0.005 ALEO");

  await test.step("one microcredit more, or the whole balance, is stopped before signing", async () => {
    for (const amount of ["0.495001", "0.5"]) {
      await send.fill({ amount });
      await expect(await send.settledButton()).toHaveText("Not enough for the fee");
      await expect(send.continueButton).toBeDisabled();
      await expect(send.screen.getByText("Not enough ALEO left for the network fee.")).toBeVisible();
    }
  });
});

test("a token send needs only 0.006 ALEO for its fee", async ({ widget }) => {
  await fakeBalances(widget, "ALEO", [
    { ...ALEO, value: "0.006" },
    { ...USDCX, value: "10" },
  ]);
  await widget.connect("Aleo");
  const send = new SendForm(widget);
  const self = await send.open("Aleo");

  await send.chooseAsset("USDCX");
  await send.fill({ amount: "1", recipient: self });
  await expect(await send.settledButton()).toHaveText("Review");
  expect(await send.reviewedFee()).toBe("0.006 ALEO");
});
