import { Chain } from "@swapkit/helpers";
import { testWalletAddress } from "../../src/chains/addresses";
import { expect, test } from "../../src/fixtures";

const MESSAGE = "SwapKit e2e: Bitget signs on Solana";

test.use({ walletName: "bitget" });

test("signs and verifies a Solana message with Bitget", async ({ widget }) => {
  await widget.openWalletMode(["SOL"]);
  await widget.connect("Solana");

  const signed = await test.step("sign in the widget, approve in Bitget", () => widget.signMessage("Solana", MESSAGE));
  expect(signed.address).toBe(await testWalletAddress(Chain.Solana));
  expect(signed.scheme).toBe("Ed25519");

  await test.step("the widget verifies it for this message only", async () => {
    expect(await widget.verifyMessage("Solana", { message: MESSAGE, signature: signed.signature })).toMatch(
      /^Valid signature/,
    );
    expect(await widget.verifyMessage("Solana", { message: `${MESSAGE}!`, signature: signed.signature })).toMatch(
      /^Invalid signature/,
    );
  });
});
