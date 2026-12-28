import { expect, test } from "../../src/fixtures";
import { INDEPENDENT_CHECKS } from "../../src/independent-signatures";

test.use({ newSeed: true, walletName: "trust" });

const CHAINS = [
  { chain: "SOL", name: "Solana", other: "HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk", scheme: "Ed25519" },
  { chain: "TRON", name: "Tron", other: "TUEZSdKsoDHQMeZwihtdoBiN46zxhGWYdH", scheme: "TIP-191" },
] as const;

for (const { chain, name, other, scheme } of CHAINS) {
  test(`signs a ${name} message with Trust Wallet after rejecting one`, async ({ widget }) => {
    // Accents and lines, because wallets that count characters instead of bytes only fail there
    const message = `SwapKit e2e: Trust signs on ${name} ✓\nSeñal 2`;
    await widget.openWalletMode([chain]);
    await widget.connect(name);

    await test.step("a rejected request says so and shows no signature", async () => {
      const notice = await widget.rejectMessage(name, "SwapKit e2e: rejected");
      expect(notice).toBe("You rejected the signature in your wallet.");
      await expect(widget.drawer.getByRole("heading", { name: /^Signature/ })).toBeHidden();
    });

    const signed = await test.step("sign in the widget, approve in the wallet", () =>
      widget.signMessage(name, message));
    expect(signed.scheme).toBe(scheme);

    await test.step("a check that shares no code with the SDK accepts it for this address and message only", () => {
      const isValid = INDEPENDENT_CHECKS[chain];
      expect(isValid({ ...signed, message })).toBe(true);
      expect(isValid({ ...signed, message: `${message}!` })).toBe(false);
      expect(isValid({ ...signed, address: other, message })).toBe(false);
    });

    await test.step("the widget's Verify screen agrees", async () => {
      const { signature } = signed;
      expect(await widget.verifyMessage(name, { message, signature })).toMatch(/^Valid signature/);
      expect(await widget.verifyMessage(name, { message: `${message}!`, signature })).toMatch(/^Invalid signature/);
    });
  });
}

test("does not offer to sign Bitcoin messages with Trust Wallet, which cannot do it", async ({ widget }) => {
  await widget.openWalletMode(["BTC"]);
  await widget.connect("Bitcoin");

  expect(await widget.listMessageActions("Bitcoin")).toEqual(["Verify message"]);
});
