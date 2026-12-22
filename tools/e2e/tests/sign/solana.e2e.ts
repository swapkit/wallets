import { expect, test } from "../../src/fixtures";
import { solanaAddressFromSeed, verifySolana } from "../../src/signatures";

const MESSAGE = "SwapKit e2e: Bitget signs on Solana";

test.use({ walletName: "bitget" });

test("signs and verifies a Solana message with Bitget", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");

  const signed = await test.step("sign in the widget, approve in Bitget", () => widget.signMessage("Solana", MESSAGE));
  expect(signed.address).toBe(await solanaAddressFromSeed());
  expect(signed.scheme).toBe("Ed25519");

  await test.step("the SDK accepts it for this address only", async () => {
    expect(await verifySolana({ ...signed, message: MESSAGE })).toBe(true);
    expect(await verifySolana({ ...signed, message: `${MESSAGE}!` })).toBe(false);
  });

  await test.step("the widget's Verify screen agrees", async () => {
    expect(await widget.verifyMessage("Solana", { message: MESSAGE, signature: signed.signature })).toMatch(
      /^Valid signature/,
    );
    expect(await widget.verifyMessage("Solana", { message: `${MESSAGE}!`, signature: signed.signature })).toMatch(
      /^Invalid signature/,
    );
  });
});
