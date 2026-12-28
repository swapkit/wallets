import { Chain, EVMChains } from "@swapkit/helpers";
import { CHAIN_CATALOG, getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { canSendOnChain } from "../../../../packages/ui/src/react/modes/wallet/lib/send-validation";
import { requireApi } from "../../src/api";
import { transferFee } from "../../src/chains/evm";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { Matrix } from "../../src/matrix";
import { BalanceLog } from "../../src/ui/balance-log";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { WalletName } from "../../src/wallets/launch";

// Only wallets whose pinned package is trusted with the test wallet
const WALLETS: WalletName[] = ["keystore", "okx"];

// The widget reads these fees from the network OKX has active, so they are missing or wrong
const WRONG_FEE_IN_OKX: Chain[] = [Chain.Avalanche, Chain.BinanceSmartChain];

test.beforeEach(async () => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode`, which bundles the widget first");
  await requireApi();
});
test.use({ trace: "off", video: "off" });

for (const walletName of WALLETS) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`${walletName} shows the funds of the test wallet and prepares a send`, async ({ widget }) => {
      const mode = new WalletMode(widget);
      const balances = new BalanceLog(widget.page);
      const matrix = new Matrix(walletName, "test wallet with funds");
      await widget.openWalletMode(CHAIN_CATALOG.map(({ chain }) => chain));
      const chains = await mode.offeredChains();
      await mode.connectAllChains();

      for (const chain of chains.filter(canSendOnChain))
        await checkFundedChain({ balances, chain, matrix, mode, walletName });

      matrix.report();
      expect(matrix.hasResults, "the test wallet has funds on some chain").toBe(true);
      expect(matrix.failures).toEqual([]);
    });
  });
}

const isEvm = (chain: Chain) => (EVMChains as readonly Chain[]).includes(chain);

type FundedCheck = { balances: BalanceLog; chain: Chain; matrix: Matrix; mode: WalletMode; walletName: WalletName };

// Closes the review instead of confirming it, so nothing is ever signed
async function checkFundedChain({ balances, chain, matrix, mode, walletName }: FundedCheck) {
  const name = getChainName(chain);
  // A chain that does not connect is reported by the chains test
  if (!(await mode.hasChain(name))) return;
  await mode.openChain(name);
  const address = await mode.shownAddress();
  const { gas, status } = await balances.of(chain, address);
  if (status === 200 && gas === 0) return matrix.untested(name, "balance", `Missing funds: ${address} is empty`);

  await matrix.check(name, "balance", async () => {
    expect(status, "status of the balance request").toBe(200);
    // The widget shows six significant digits
    await expect.poll(async () => Math.abs((await mode.shownBalance()) / gas - 1)).toBeLessThan(0.0001);
  });
  if (gas === 0) return;

  const send = new SendForm(mode.widget);
  await mode.drawer.getByRole("button", { exact: true, name: "Send" }).click();
  if (walletName === "okx" && WRONG_FEE_IN_OKX.includes(chain))
    matrix.untested(name, "send reaches the review", "The fee is read from the network OKX has active");
  else
    await matrix.check(name, "send reaches the review", async () => {
      await send.fill({ amount: (gas / 10).toFixed(6), recipient: address });
      await expect(await send.settledButton()).toHaveText("Review");
      const fee = (await send.reviewedFee()) ?? "";
      // Tron is free while the daily bandwidth lasts
      expect(fee).toMatch(chain === Chain.Tron ? /\d|Free/ : /\d/);
      if (isEvm(chain)) {
        // Networks differ by far more than this, so a fee read from another one stands out
        const ratio = Number(fee.split(" ")[0]) / (await transferFee(chain, address));
        expect(ratio, `${fee} against the usual fee of ${name}`).toBeGreaterThan(0.25);
        expect(ratio, `${fee} against the usual fee of ${name}`).toBeLessThan(4);
      }
      return `fee ${fee}`;
    });
  await matrix.check(name, "more than the balance is blocked", async () => {
    await send.fill({ amount: String(Math.ceil(gas * 2)), recipient: address });
    await expect(send.continueButton).toHaveText(/^Not enough /);
    await expect(send.continueButton).toBeDisabled();
  });
}
