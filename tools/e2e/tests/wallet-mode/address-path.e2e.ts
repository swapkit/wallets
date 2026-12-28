import { Chain } from "@swapkit/helpers";
import { CHAIN_CATALOG, getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { addressAtPath } from "../../src/chains/addresses";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { Matrix } from "../../src/matrix";
import { WalletMode } from "../../src/ui/wallet-mode";

test.beforeEach(() => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode`, which bundles the widget first");
});
test.use({ trace: "off", video: "off", walletName: "new-keystore" });

test("keystore switches to the next account of every chain that allows it", async ({ widget }) => {
  const mode = new WalletMode(widget);
  const matrix = new Matrix("keystore", "address path");
  await widget.openWalletMode(
    CHAIN_CATALOG.map(({ chain }) => chain),
    { addressPath: true },
  );
  const chains = await mode.offeredChains();
  await mode.connectAllChains();

  for (const chain of chains) {
    const name = getChainName(chain);
    await mode.openChain(name);
    if (!(await mode.moreActions()).includes("Address path")) continue;
    if (chain === Chain.Quantus) {
      matrix.untested(name, "next account", "It only takes custom paths");
      continue;
    }
    const before = await mode.shownAddress();

    await matrix.check(name, "next account", async () => {
      const { address, path } = await mode.switchToNextAccount();
      expect(address).not.toBe(before);
      expect(address).toBe(addressAtPath(chain, path, widget.wallet.seedPhrase()));
      return path;
    });
  }

  matrix.report();
  expect(matrix.rows, "chains with an address path").not.toEqual([]);
  expect(matrix.failures).toEqual([]);
});
