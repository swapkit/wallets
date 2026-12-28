import { expect, test } from "../../src/fixtures";

const MESSAGE = "SwapKit e2e: MetaMask signs on Solana, ñ €";
const OTHER_ADDRESS = "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg";

test.use({ newSeed: true, walletName: "metamask" });

test("signs and verifies a Solana message with MetaMask", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");

  const signed = await widget.signMessage("Solana", MESSAGE);
  expect(signed.scheme).toBe("Ed25519");

  await test.step("the widget verifies it for this address and message only", async () => {
    const { signature } = signed;
    expect(await widget.verifyMessage("Solana", { message: MESSAGE, signature })).toMatch(/^Valid signature/);
    expect(await widget.verifyMessage("Solana", { message: `${MESSAGE}!`, signature })).toMatch(/^Invalid signature/);
    expect(await widget.verifyMessage("Solana", { address: OTHER_ADDRESS, message: MESSAGE, signature })).toMatch(
      /^Invalid signature/,
    );
  });
});

test("says that the signature was rejected in MetaMask, and signs on the next try", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");

  expect(await widget.rejectMessage("Solana", MESSAGE)).toBe("You rejected the signature in your wallet.");
  await expect(widget.drawer.getByRole("heading", { name: /^Signature/ })).toBeHidden();

  const { signature } = await widget.signMessage("Solana", MESSAGE);
  expect(await widget.verifyMessage("Solana", { message: MESSAGE, signature })).toMatch(/^Valid signature/);
});

test("signs with a MetaMask session that was already open before a reload", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");
  await widget.page.reload();
  await widget.reconnect("Solana");

  const { signature } = await widget.signMessage("Solana", MESSAGE);
  expect(await widget.verifyMessage("Solana", { message: MESSAGE, signature })).toMatch(/^Valid signature/);
});
