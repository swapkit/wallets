import { expect, test } from "../../src/fixtures";
import { tonPublicKeyFromSeed, verifyTon } from "../../src/signatures";

const MESSAGE = "SwapKit e2e: OneKey signs on TON";

test.use({ walletName: "onekey" });

test("signs and verifies a TON message with OneKey", async ({ widget }) => {
  await widget.openWalletMode(["TON"]);
  await widget.connect("TON");

  const signed = await test.step("sign in the widget, approve in OneKey", () => widget.signMessage("TON", MESSAGE));
  expect(signed.scheme).toBe("TON Connect");
  expect(signed.fields.Domain).toBe(new URL(widget.page.url()).host);
  expect(signed.fields.Timestamp).toMatch(/^\d+$/);
  const params = {
    address: signed.address,
    domain: signed.fields.Domain ?? "",
    message: MESSAGE,
    signature: signed.signature,
    timestamp: Number(signed.fields.Timestamp),
  };

  await test.step("the signature checks out against the key derived from the seed", async () => {
    const publicKey = await tonPublicKeyFromSeed();
    expect(await verifyTon({ ...params, publicKey })).toBe(true);
    expect(await verifyTon({ ...params, message: `${MESSAGE}!`, publicKey })).toBe(false);
  });

  await test.step("the widget's Verify screen", async () => {
    const fields = { Domain: params.domain, Timestamp: String(params.timestamp) };
    expect(await widget.verifyMessage("TON", { fields, message: `${MESSAGE}!`, signature: signed.signature })).toMatch(
      /^Invalid signature/,
    );
    // The widget reads the public key from the wallet contract, so an unused TON wallet cannot verify as valid
    const verdict = await widget.verifyMessage("TON", { fields, message: MESSAGE, signature: signed.signature });
    test.info().annotations.push({ description: verdict, type: "verify-genuine" });
  });
});
