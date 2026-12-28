import { expect, test } from "../../src/fixtures";
import { needsUnreleased } from "../../src/known-issues";

const OTHER_ADDRESS =
  "addr1qy8ac7qqy0vtulyl7wntmsxc6wex80gvcyjy33qffrhm7sh927ysx5sftuw0dlft05dz3c7revpf7jx0xnlcjz3g69mq4afdhv";

test.beforeEach(() => needsUnreleased("wallets PR 335 and sdk PR 593"));

test.use({ newSeed: true });

for (const walletName of ["eternl", "lace", "okx"] as const) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`signs a Cardano message with ${walletName} after rejecting one`, async ({ widget }) => {
      const message = `SwapKit e2e: ${walletName} signs on Cardano, ñ`;
      await widget.openWalletMode(["ADA"]);
      await widget.connect("Cardano");

      await test.step("a rejected request says so and shows no signature", async () => {
        const notice = await widget.rejectMessage("Cardano", "SwapKit e2e: rejected");
        expect(notice).toBe("You rejected the signature in your wallet.");
        await expect(widget.drawer.getByRole("heading", { name: /^Signature/ })).toBeHidden();
      });

      const signed = await test.step("sign in the widget, approve in the wallet", () =>
        widget.signMessage("Cardano", message));
      expect(signed.scheme).toBe("CIP-8");

      await test.step("the widget verifies it for this address and message only", async () => {
        const { fields, signature } = signed;
        const verify = (input: { address?: string; message: string }) =>
          widget.verifyMessage("Cardano", { ...input, fields, signature });
        expect(await verify({ message })).toMatch(/^Valid signature/);
        expect(await verify({ message: `${message}!` })).toMatch(/^Invalid signature/);
        expect(await verify({ address: OTHER_ADDRESS, message })).toMatch(/^Invalid signature/);
      });
    });
  });
}
