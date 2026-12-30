import { Chain } from "@swapkit/helpers";
import { verifyMessage } from "ethers";
import { addressesFromSeed } from "../../src/chains/addresses";
import { secondAccount } from "../../src/chains/recipients";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { withoutSpaces } from "../../src/hardware/drivers";
import { SEND_AMOUNTS } from "../../src/needed-funds";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { Widget } from "../../src/ui/widget";

const ETHEREUM = { chain: Chain.Ethereum, name: "Ethereum" } as const;
const BITCOIN = { chain: Chain.Bitcoin, name: "Bitcoin" } as const;
const CASES = [
  { ...ETHEREUM, walletName: "ledger-ethereum" },
  { ...BITCOIN, walletName: "ledger-bitcoin" },
  { ...ETHEREUM, walletName: "trezor" },
  { ...BITCOIN, walletName: "trezor" },
] as const;
const MESSAGE = "SwapKit e2e: signed on the device";

const onDevice = ({ wallet }: Widget) => withoutSpaces(wallet.devicePages?.join("") ?? "").toLowerCase();

test.beforeEach(() => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:hardware`, which bundles the widget first");
});
// Traces keep the pages of Trezor Suite, which has the whole wallet open
test.use({ trace: "off" });

for (const { chain, name, walletName } of CASES) {
  test.describe(`${walletName} on ${name}`, () => {
    test.use({ walletName });

    test("connects and signs a message shown on the device", async ({ widget }) => {
      await widget.openWalletMode([chain]);
      await new WalletMode(widget).connectAllChains();

      const { address, signature } = await widget.signMessage(name, MESSAGE);
      const own = addressesFromSeed([chain], widget.wallet.seedPhrase())[chain] ?? [];
      expect(own.map((candidate) => candidate.toLowerCase())).toContain(address.toLowerCase());
      expect(onDevice(widget)).toContain(withoutSpaces(MESSAGE).toLowerCase());
      // The widget verifies no Ethereum messages
      if (chain === Chain.Ethereum) return expect(verifyMessage(MESSAGE, signature)).toBe(address);
      expect(await widget.verifyMessage(name, { message: MESSAGE, signature })).toMatch(/^Valid signature/);
    });

    test("says that a message was rejected on the device", async ({ widget }) => {
      await widget.openWalletMode([chain]);
      await new WalletMode(widget).connectAllChains();
      expect(await widget.rejectMessage(name, MESSAGE)).toBe("You rejected the signature in your wallet.");
    });

    test("shows the amount and the recipient of a payment, and sends nothing once rejected", async ({ widget }) => {
      const amount = SEND_AMOUNTS[chain].sent;
      const recipient = secondAccount(chain, widget.wallet.seedPhrase());
      await widget.openWalletMode([chain]);
      await new WalletMode(widget).connectAllChains();
      const send = new SendForm(widget);
      await send.open(name);
      await send.fill({ amount, recipient });

      const said = await send.confirmAndReject({ amount, recipient }, async () => {
        await widget.wallet.driver.rejectTransaction?.(widget.wallet.context);
      });
      expect(onDevice(widget)).toContain(recipient.toLowerCase());
      expect(onDevice(widget)).toContain(amount);
      expect(said).toContain("Cancelled in");
      expect(said).not.toContain("may have gone through");
    });
  });
}
