import { Chain } from "@swapkit/helpers";
import { testWalletAddress } from "../../src/chains/addresses";
import { expect, test } from "../../src/fixtures";

const MESSAGE = "SwapKit e2e: Bitget signs on Sui";

test.use({ walletName: "bitget" });

test("signs and verifies a Sui message with Bitget", async ({ widget }) => {
  await widget.openWalletMode(["SUI"]);
  await widget.connect("Sui");

  const signed = await test.step("sign in the widget, approve in Bitget", () => widget.signMessage("Sui", MESSAGE));
  expect(signed.address).toBe(await testWalletAddress(Chain.Sui));
  expect(signed.scheme).toBe("Sui personal message");

  await test.step("the widget verifies it for this message only", async () => {
    const { signature } = signed;
    expect(await widget.verifyMessage("Sui", { message: MESSAGE, signature })).toMatch(/^Valid signature/);
    expect(await widget.verifyMessage("Sui", { message: `${MESSAGE}!`, signature })).toMatch(/^Invalid signature/);
  });
});
