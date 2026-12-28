import { expect, test } from "../../src/fixtures";
import { INDEPENDENT_CHECKS } from "../../src/independent-signatures";
import { needsUnreleased } from "../../src/known-issues";
import { suiAddressFromSeed } from "../../src/signatures";

test.beforeEach(() => needsUnreleased("wallets PR 321 and sdk PR 589"));

const WALLETS = ["bitget", "okx", "onekey"] as const;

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

      await test.step("a check that shares no code with the SDK accepts it for this message only", () => {
        expect(INDEPENDENT_CHECKS.SUI({ ...signed, message })).toBe(true);
        expect(INDEPENDENT_CHECKS.SUI({ ...signed, message: `${message}!` })).toBe(false);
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
