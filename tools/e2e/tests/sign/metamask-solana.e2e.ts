import { expect, test } from "../../src/fixtures";
import { INDEPENDENT_CHECKS } from "../../src/independent-signatures";

const MESSAGE = "SwapKit e2e: MetaMask signs on Solana, ñ €";
const OTHER_ADDRESS = "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg";

const isValid = INDEPENDENT_CHECKS.SOL;

test.use({ newSeed: true, walletName: "metamask" });

test("signs and verifies a Solana message with MetaMask", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");

  const signed = await widget.signMessage("Solana", MESSAGE);
  expect(signed.scheme).toBe("Ed25519");

  await test.step("a check that shares no code with the SDK accepts it for this address and message only", () => {
    expect(isValid({ ...signed, message: MESSAGE })).toBe(true);
    expect(isValid({ ...signed, message: `${MESSAGE}!` })).toBe(false);
    expect(isValid({ ...signed, address: OTHER_ADDRESS, message: MESSAGE })).toBe(false);
  });

  await test.step("the widget's Verify screen agrees", async () => {
    const { signature } = signed;
    expect(await widget.verifyMessage("Solana", { message: MESSAGE, signature })).toMatch(/^Valid signature/);
    expect(await widget.verifyMessage("Solana", { message: `${MESSAGE}!`, signature })).toMatch(/^Invalid signature/);
  });
});

test("says that the signature was rejected in MetaMask, and signs on the next try", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");

  expect(await widget.rejectMessage("Solana", MESSAGE)).toBe("You rejected the signature in your wallet.");
  await expect(widget.drawer.getByRole("heading", { name: /^Signature/ })).toBeHidden();

  const signed = await widget.signMessage("Solana", MESSAGE);
  expect(isValid({ ...signed, message: MESSAGE })).toBe(true);
});

test("signs with a MetaMask session that was already open before a reload", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");
  await widget.page.reload();
  await widget.reconnect("Solana");

  const signed = await widget.signMessage("Solana", MESSAGE);
  expect(isValid({ ...signed, message: MESSAGE })).toBe(true);
});
