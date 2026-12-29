import { Chain } from "@swapkit/helpers";
import { getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { requireApi } from "../../src/api";
import { addressAtPath } from "../../src/chains/addresses";
import { waitForSuccessfulTransaction } from "../../src/chains/evm";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { reportTransaction } from "../../src/links";
import { Matrix } from "../../src/matrix";
import { SEND_AMOUNTS, type SendChain } from "../../src/needed-funds";
import { approveInPopup } from "../../src/popup";
import { BalanceLog } from "../../src/ui/balance-log";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { WalletName } from "../../src/wallets/launch";
import { phantomServerAnswers } from "../../src/wallets/phantom";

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
test.use({ trace: "off", video: "off" });

for (const { chains, walletName } of WALLETS) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`${walletName} sends on every chain it supports`, { tag: "@funds" }, async ({ widget }) => {
      test.setTimeout(30 * 60_000);
      const matrix = new Matrix(walletName, "real sends");
      const mode = new WalletMode(widget);
      const balances = new BalanceLog(widget.page);
      await widget.openWalletMode(chains);
      await mode.connectAllChains();

      for (const chain of chains) {
        const name = getChainName(chain);
        const { needed, sent } = SEND_AMOUNTS[chain];
        if (walletName === "phantom" && !(await phantomServerAnswers(widget.page))) {
          matrix.untested(name, "sends", "Phantom's server does not answer from here");
          continue;
        }
        let address = "";
        let before = 0;
        const read = await matrix.check(name, "balance", async () => {
          await mode.openChain(name);
          address = await mode.shownAddress();
          before = await balances.fresh(chain, address);
        });
        if (!read) continue;
        if (before < needed) {
          matrix.untested(name, "sends", `Missing funds: ${address} holds ${before} and needs ${needed}`);
          continue;
        }

        await matrix.check(name, "sends", async () => {
          const link = await sendFrom(mode, name, sent, recipientOn(chain, address, widget.wallet.seedPhrase()));
          // Trust pays the fee itself on BNB Chain, and then the balance stays the same
          if (chain === Chain.BinanceSmartChain) {
            const { from, status } = await waitForSuccessfulTransaction(chain, link.split("/").at(-1) ?? "");
            expect({ from, status }).toEqual({ from: address, status: 1 });
          } else
            await expect
              .poll(() => balances.fresh(chain, address), { intervals: [5_000], timeout: 5 * 60_000 })
              .toBeLessThan(before);
          return link;
        });
      }

      await matrix.report();
      expect(matrix.failures).toEqual([]);
      const sentAny = chains.some((chain) => matrix.passed(getChainName(chain), "sends"));
      test.info().skip(!sentAny, "Nothing could be sent, see its table");
    });
  });
}

// To itself, so a run only costs the fee. Tron refuses that, so there it goes to the second account of the same seed
function recipientOn(chain: SendChain, address: string, phrase: string) {
  if (chain !== Chain.Tron) return address;
  const second = addressAtPath(chain, "m/44'/195'/0'/0/1", phrase);
  if (!second) throw new Error("The second Tron account could not be derived");
  return second;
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
