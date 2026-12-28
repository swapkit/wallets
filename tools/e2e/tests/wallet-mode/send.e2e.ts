import type { Page } from "@playwright/test";
import { Chain } from "@swapkit/helpers";
import { getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { requireApi } from "../../src/api";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { reportTransaction } from "../../src/links";
import { Matrix } from "../../src/matrix";
import { neededToLend, SEND_AMOUNTS, type SendChain } from "../../src/needed-funds";
import { approveInPopup } from "../../src/popup";
import { BalanceLog } from "../../src/ui/balance-log";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { WalletName } from "../../src/wallets/launch";

const WALLETS: { chains: SendChain[]; walletName: WalletName }[] = [
  { chains: [Chain.BinanceSmartChain, Chain.Solana], walletName: "trust" },
  { chains: [Chain.Ethereum, Chain.Solana], walletName: "phantom" },
  { chains: [Chain.Cosmos, Chain.THORChain], walletName: "keplr" },
  { chains: [Chain.Tron], walletName: "tronlink" },
];

test.beforeEach(async () => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode:send`, which bundles the widget first");
  await requireApi();
});
// The wallet under test is always new: it gets a few cents from the test wallet and sends them back
test.use({ newSeed: true, trace: "off", video: "off" });

for (const { chains, walletName } of WALLETS) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`${walletName} sends funds back to the test wallet`, { tag: "@funds" }, async ({ funder, widget }) => {
      test.setTimeout(30 * 60_000);
      const matrix = new Matrix(`${walletName}, real sends`);
      const lender = new WalletMode(funder);
      const borrower = new WalletMode(widget);
      const balances = new BalanceLog(widget.page);
      await Promise.all([funder.openWalletMode(chains), widget.openWalletMode(chains)]);
      await lender.connectAllChains();
      await borrower.connectAllChains();

      for (const chain of chains) {
        const name = getChainName(chain);
        const { lent, returned } = SEND_AMOUNTS[chain];
        if (walletName === "phantom" && !(await phantomServerAnswers(widget.page))) {
          matrix.untested(name, "sends", "Phantom's server does not answer from here");
          continue;
        }
        await lender.openChain(name);
        const testAddress = await lender.shownAddress();
        const held = await balances.fresh(chain, testAddress);
        if (held < neededToLend(chain)) {
          const detail = `Missing funds: ${testAddress} holds ${held} and needs ${neededToLend(chain)}`;
          matrix.untested(name, "sends", detail);
          continue;
        }
        await borrower.openChain(name);
        const address = await borrower.shownAddress();

        const isFunded = await matrix.check(name, "receives", async () => {
          const link = await sendFrom(lender, name, lent, address);
          await expect
            .poll(() => balances.fresh(chain, address), { intervals: [5_000], timeout: 5 * 60_000 })
            .toBeGreaterThanOrEqual(Number(lent));
          return link;
        });
        if (!isFunded) continue;

        await matrix.check(name, "sends", async () => {
          await borrower.refresh();
          const link = await sendFrom(borrower, name, returned, testAddress);
          await expect
            .poll(() => balances.fresh(chain, address), { intervals: [5_000], timeout: 5 * 60_000 })
            .toBeLessThan(Number(lent) - Number(returned) / 2);
          return link;
        });
      }

      matrix.report();
      test.info().skip(!matrix.hasResults, "Nothing could be sent, see its table");
      expect(matrix.failures).toEqual([]);
    });
  });
}

// Without its server Phantom cannot reach Ethereum and blocks Solana as unsafe, so the funds lent would be stuck
function phantomServerAnswers(page: Page) {
  return page.evaluate(() => {
    const { phantom } = window as unknown as {
      phantom: { ethereum: { request: (request: { method: string; params: unknown[] }) => Promise<unknown> } };
    };
    return phantom.ethereum.request({ method: "eth_getBlockByNumber", params: ["latest", false] }).then(
      (block) => !!block,
      () => false,
    );
  });
}

async function sendFrom(mode: WalletMode, chainName: string, amount: string, recipient: string) {
  await mode.openChain(chainName);
  await mode.drawer.getByRole("button", { exact: true, name: "Send" }).click();
  const send = new SendForm(mode.widget);
  await send.fill({ amount, recipient });

  await Promise.race([send.confirm(), approveEveryWindow(mode)]);

  const link = (await send.screen.getByRole("link").getAttribute("href")) ?? "";
  reportTransaction(link);
  return link;
}

// Presses through the wallet's windows, and says which one is left open if the send does not end in time
async function approveEveryWindow({ widget: { page, wallet } }: WalletMode) {
  const { context, driver, extensionId } = wallet;
  if (!driver.transactionPopup) return new Promise<never>(() => {});
  // Trust can take minutes to process its own approval
  const deadline = Date.now() + 6 * 60_000;
  let lastSeen = "";
  while (Date.now() < deadline) {
    if (await page.getByText("Payment sent").isVisible()) return;
    await approveInPopup(context, extensionId, { ...driver.transactionPopup, timeoutMs: 3000 }).catch(
      (error: Error) => (lastSeen = error.message),
    );
  }
  throw new Error(`The send was not approved in time. ${lastSeen}`);
}
