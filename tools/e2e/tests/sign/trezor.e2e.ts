import { expect, test } from "../../src/fixtures";

const ADDRESS = "t1XVXWCvpMgBvUaed4XDqWtgQgJSu1Ghz7F";
const OTHER_ADDRESS = "t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs";

test.use({ walletName: "trezor" });

test("signs a Zcash message with Trezor after cancelling one on the device", async ({ widget }) => {
  const message = "SwapKit e2e: Trezor signs, ñ €";
  await widget.openWalletMode(["ZEC"]);
  await widget.connect("Zcash");

  await test.step("a cancelled request says so and shows no signature", async () => {
    const notice = await widget.rejectMessage("Zcash", "SwapKit e2e: cancelled");
    expect(notice).toBe("You rejected the signature in your wallet.");
    await expect(widget.drawer.getByRole("heading", { name: /^Signature/ })).toBeHidden();
  });

  const { address, scheme, signature } = await widget.signMessage("Zcash", message);
  expect({ address, scheme }).toEqual({ address: ADDRESS, scheme: "BIP-137" });

  await test.step("the widget verifies it for this address and message only", async () => {
    expect(await widget.verifyMessage("Zcash", { message, signature })).toMatch(/^Valid signature/);
    expect(await widget.verifyMessage("Zcash", { message: `${message}!`, signature })).toMatch(/^Invalid signature/);
    expect(await widget.verifyMessage("Zcash", { address: OTHER_ADDRESS, message, signature })).toMatch(
      /^Invalid signature/,
    );
  });
});
