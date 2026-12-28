import { Chain } from "@swapkit/helpers";
import { testWalletAddress } from "../../src/chains/addresses";
import { expect, test } from "../../src/fixtures";
import { needsUnreleased } from "../../src/known-issues";

test.beforeEach(() => needsUnreleased("wallets PR 321 and sdk PR 589"));

const WALLETS = ["bitget", "okx"] as const;

for (const walletName of WALLETS) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`signs and verifies a Sui message with ${walletName}`, async ({ widget }) => {
      const message = `SwapKit e2e: ${walletName} signs on Sui`;
      await widget.openWalletMode(["SUI"]);
      await widget.connect("Sui");

      const signed = await test.step("sign in the widget, approve in the wallet", () =>
        widget.signMessage("Sui", message));
      expect(signed.address).toBe(await testWalletAddress(Chain.Sui));
      expect(signed.scheme).toBe("Sui personal message");

      await test.step("the widget verifies it for this message only", async () => {
        expect(await widget.verifyMessage("Sui", { message, signature: signed.signature })).toMatch(/^Valid signature/);
        expect(await widget.verifyMessage("Sui", { message: `${message}!`, signature: signed.signature })).toMatch(
          /^Invalid signature/,
        );
      });
    });
  });
}
