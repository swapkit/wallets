import { Chain } from "@swapkit/helpers";
import { getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { addressAtPath } from "../../src/chains/addresses";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { Matrix } from "../../src/matrix";
import { WalletMode } from "../../src/ui/wallet-mode";

// One chain per family: the chains of a family share how their paths are built
const CHAINS = [
  Chain.Ethereum,
  Chain.Bitcoin,
  Chain.Cosmos,
  Chain.Solana,
  Chain.Tron,
  Chain.Ripple,
  Chain.Cardano,
  Chain.Sui,
  Chain.Near,
  Chain.Stellar,
  Chain.Aptos,
  Chain.Aleo,
];

test.beforeEach(() => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode`, which bundles the widget first");
});
test.use({ trace: "off", video: "off" });

test("keystore switches to the next account of each chain family", async ({ widget }) => {
  const mode = new WalletMode(widget);
  const matrix = new Matrix("keystore", "address path");
  await widget.openWalletMode(CHAINS, { addressPath: true });
  await mode.connectAllChains();

  for (const chain of CHAINS) {
    const name = getChainName(chain);
    await matrix.check(name, "next account", async () => {
      await mode.openChain(name);
      const before = await mode.shownAddress();
      const { address, path } = await mode.switchToNextAccount();
      expect(address).not.toBe(before);
      expect(address).toBe(addressAtPath(chain, path, widget.wallet.seedPhrase()));
      return path;
    });
  }

  await matrix.report();
  expect(matrix.failures).toEqual([]);
});
