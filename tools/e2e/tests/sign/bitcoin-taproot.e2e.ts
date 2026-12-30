import { expect, test } from "../../src/fixtures";

const OTHER_ADDRESS = "bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr";

// Both wallets connect with their Taproot address unless the user chooses another one
for (const walletName of ["okx", "bitget"] as const) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`signs a message from a Bitcoin Taproot address with ${walletName} after rejecting one`, async ({
      widget,
    }) => {
      const message = `SwapKit e2e: ${walletName} signs from Taproot ✓\nSeñal 2`;
      await widget.openWalletMode(["BTC"]);
      await widget.connect("Bitcoin");

      await test.step("a rejected request says so and shows no signature", async () => {
        const notice = await widget.rejectMessage("Bitcoin", "SwapKit e2e: rejected");
        expect(notice).toBe("You rejected the signature in your wallet.");
        await expect(widget.drawer.getByRole("heading", { name: /^Signature/ })).toBeHidden();
      });

      const signed = await test.step("sign in the widget, approve in the wallet", () =>
        widget.signMessage("Bitcoin", message));
      expect(signed.address).toMatch(/^bc1p/);
      expect(signed.scheme).toBe("BIP-322");

      await test.step("the widget verifies it for this address and message only", async () => {
        const { signature } = signed;
        const verify = (input: { address?: string; message: string }) =>
          widget.verifyMessage("Bitcoin", { ...input, signature });
        expect(await verify({ message })).toMatch(/^Valid signature/);
        expect(await verify({ message: `${message}!` })).toMatch(/^Invalid signature/);
        expect(await verify({ address: OTHER_ADDRESS, message })).toMatch(/^Invalid signature/);
      });
    });
  });
}
