import type { ExtensionName } from "../src/extensions";
import { expect, test } from "../src/fixtures";
import { suiAddressFromSeed, verifySui } from "../src/signatures";

const WALLETS: ExtensionName[] = ["bitget", "okx", "onekey"];

for (const walletName of WALLETS) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`signs and verifies a Sui message with ${walletName}`, async ({ widget }) => {
      const message = `SwapKit e2e: ${walletName} signs on Sui`;
      await widget.openWalletMode(["SUI"]);
      await widget.connect("Sui");

      const signed = await test.step("sign in the widget, approve in the wallet", () =>
        widget.signMessage("Sui", message));
      expect(signed.address).toBe(await suiAddressFromSeed());
      expect(signed.scheme).toBe("Sui personal message");

      await test.step("the SDK accepts it for this address and message only", async () => {
        expect(await verifySui({ ...signed, message })).toBe(true);
        expect(await verifySui({ ...signed, message: `${message}!` })).toBe(false);
      });

      await test.step("the widget's Verify screen agrees", async () => {
        expect(await widget.verifyMessage("Sui", { message, signature: signed.signature })).toMatch(/^Valid signature/);
        expect(await widget.verifyMessage("Sui", { message: `${message}!`, signature: signed.signature })).toMatch(
          /^Invalid signature/,
        );
      });
    });
  });
}
