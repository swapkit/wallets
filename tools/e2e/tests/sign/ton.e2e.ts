import { expect, test } from "../../src/fixtures";
import { verifyTon } from "../../src/independent-signatures";
import { needsUnreleased } from "../../src/known-issues";
import { tonPublicKeyFromSeed } from "../../src/signatures";

test.beforeEach(() => needsUnreleased("wallets PR 322 and sdk PR 590"));

const MESSAGE = "SwapKit e2e: OneKey signs on TON";

test.use({ walletName: "onekey" });

test("signs and verifies a TON message with OneKey", async ({ widget }) => {
  await widget.openWalletMode(["TON"]);
  await widget.connect("TON");

  const signed = await test.step("sign in the widget, approve in OneKey", () => widget.signMessage("TON", MESSAGE));
  expect(signed.scheme).toBe("TON Connect");
  expect(signed.fields.Domain).toBe(new URL(widget.page.url()).host);
  expect(signed.fields.Timestamp).toMatch(/^\d+$/);
  await test.step("the signature checks out against the key derived from the seed", async () => {
    const publicKey = await tonPublicKeyFromSeed();
    expect(verifyTon({ ...signed, message: MESSAGE }, publicKey)).toBe(true);
    expect(verifyTon({ ...signed, message: `${MESSAGE}!` }, publicKey)).toBe(false);
  });

  // The state init is what lets a wallet that was never used verify, so it goes with the other fields
  expect(signed.fields["Wallet state init"]).toBeTruthy();
  await test.step("the widget's Verify screen agrees", async () => {
    const { fields, signature } = signed;
    expect(await widget.verifyMessage("TON", { fields, message: MESSAGE, signature })).toMatch(/^Valid signature/);
    expect(await widget.verifyMessage("TON", { fields, message: `${MESSAGE}!`, signature })).toMatch(
      /^Invalid signature/,
    );
  });
});
