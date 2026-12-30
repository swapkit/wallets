import { Chain } from "@swapkit/helpers";
import { CHAIN_CATALOG, getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { canSendOnChain } from "../../../../packages/ui/src/react/modes/wallet/lib/send-validation";
import { requireApi } from "../../src/api";
import { addressesFromSeed, notedAddress } from "../../src/chains/addresses";
import { isEvm, transferFee } from "../../src/chains/evm";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { Matrix } from "../../src/matrix";
import { BalanceLog } from "../../src/ui/balance-log";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { WalletName } from "../../src/wallets/launch";
import { phantomServerAnswers } from "../../src/wallets/phantom";

const WALLETS: WalletName[] = [
  "keystore",
  "bitget",
  "coinbase",
  "okx",
  "metamask",
  "phantom",
  "trust",
  "keplr",
  "tronlink",
];
// The widget offers them, but the wallet cannot connect them. MetaMask needs the widget to add its networks: API-4968
const NOT_IN_WALLET: Partial<Record<WalletName, Chain[]>> = {
  metamask: [Chain.Avalanche, Chain.Berachain, Chain.Gnosis, Chain.Hyperevm, Chain.Robinhood, Chain.XLayer],
  trust: [Chain.Ton],
};
// The widget shows no fee or a wrong one here. On EVM it reads it from the network the wallet has active
const WRONG_FEE: Partial<Record<WalletName, Chain[]>> = {
  bitget: [Chain.Avalanche, Chain.Base, Chain.BinanceSmartChain],
  coinbase: [Chain.Avalanche, Chain.Base, Chain.BinanceSmartChain],
  okx: [Chain.Avalanche, Chain.BinanceSmartChain, Chain.Bitcoin],
  trust: [Chain.Avalanche, Chain.BinanceSmartChain],
};
const ALL_CHAINS = CHAIN_CATALOG.map(({ chain }) => chain);

test.beforeEach(async () => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode`, which bundles the widget first");
  await requireApi();
});
// A trace of dozens of chain screens weighs more than it helps: the matrix already names what failed
test.use({ trace: "off", video: "off" });

for (const walletName of WALLETS) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`${walletName} works on every chain the widget offers for it`, async ({ widget }) => {
      const mode = new WalletMode(widget);
      const balances = new BalanceLog(widget.page);
      const matrix = new Matrix(walletName);
      await widget.openWalletMode(ALL_CHAINS);
      const chains = await mode.offeredChains();
      const own = addressesFromSeed(chains, widget.wallet.seedPhrase());
      await mode.connectAllChains();

      for (const chain of chains) {
        if (NOT_IN_WALLET[walletName]?.includes(chain))
          matrix.untested(getChainName(chain), "connect", "The wallet does not have this network");
        else await checkChain({ balances, chain, matrix, mode, own: own[chain] ?? [], walletName });
      }

      await mode.openHome();
      const connected = chains.map(getChainName).filter((name) => matrix.passed(name, "connect"));
      const first = connected[0] ?? "";
      await mode.openChain(first);
      const address = await mode.shownAddress();
      await matrix.check("Whole wallet", "refresh", () => mode.refresh());
      await matrix.check("Whole wallet", "reconnect after reload", async () => {
        await widget.page.reload();
        await mode.connectAllChains();
        await mode.openChain(first);
        expect(await mode.shownAddress()).toBe(address);
      });
      await matrix.check("Whole wallet", "disconnect", () => mode.disconnect());

      await matrix.report();
      expect(matrix.failures).toEqual([]);
    });
  });
}

type ChainCheck = {
  balances: BalanceLog;
  chain: Chain;
  matrix: Matrix;
  mode: WalletMode;
  own: string[];
  walletName: WalletName;
};

async function checkChain({ balances, chain, matrix, mode, own, walletName }: ChainCheck) {
  const name = getChainName(chain);
  let address = "";
  const connected = await matrix.check(name, "connect", async () => {
    await mode.openChain(name);
    address = await mode.shownAddress();
  });
  if (!connected) return;

  const dependsOnWallet = chain === Chain.Starknet || (chain === Chain.Ton && walletName !== "keystore");
  const noted = notedAddress(walletName, chain);
  const expected = dependsOnWallet ? [noted ?? ""] : own;
  if (dependsOnWallet && !noted)
    matrix.untested(name, "address", `Set E2E_ADDRESS_${walletName.toUpperCase()}_${chain} to check it`);
  else
    await matrix.check(name, "address", () => {
      const exact = expected.includes(address);
      // Only EVM addresses mean the same in any case
      if (isEvm(chain)) expect(expected.map((candidate) => candidate.toLowerCase())).toContain(address.toLowerCase());
      else expect(expected).toContain(address);
      return Promise.resolve(exact ? "" : "shown in lowercase, without its checksum");
    });

  const { gas, status } = await balances.of(chain, address);
  await matrix.check(name, "balance", async () => {
    // The widget shows a failed request as an empty wallet
    expect(status, "status of the balance request").toBe(200);
    // It also shows 0 until the balance arrives, and six significant digits of it
    await expect.poll(async () => Math.abs((await mode.shownBalance()) - gas)).toBeLessThanOrEqual(gas / 10_000);
  });

  await matrix.check(name, "receive", async () => {
    await mode.drawer.getByRole("button", { exact: true, name: "Receive" }).click();
    await expect(mode.drawer.getByRole("img", { name: `QR code of your ${name} address` })).toBeVisible();
    await expect(mode.drawer.getByText(address, { exact: true })).toBeVisible();
  });

  await matrix.check(name, "more actions", async () => {
    await mode.openChain(name);
    return mode.moreActions();
  });

  if (!canSendOnChain(chain)) return matrix.untested(name, "send is blocked", "The widget has no sends on this chain");
  const send = new SendForm(mode.widget);
  await matrix.check(name, "send is blocked", async () => {
    await mode.drawer.getByRole("button", { exact: true, name: "Send" }).click();
    await send.fill({ amount: "1", recipient: "not an address!" });
    await expect(mode.drawer.getByRole("button", { name: "Check the address" })).toBeDisabled();

    await send.fill({ amount: String(Math.ceil(gas * 2) || 1), recipient: address });
    await expect(mode.drawer.getByText(`${name} address`, { exact: true })).toBeVisible();
    await expect(send.continueButton).toHaveText(/^Not enough /);
    await expect(send.continueButton).toBeDisabled();
  });

  if (gas === 0) return matrix.untested(name, "send reaches the review", `Missing funds: ${address} is empty`);
  if (WRONG_FEE[walletName]?.includes(chain))
    return matrix.untested(name, "send reaches the review", "The widget shows no fee or a wrong one here");
  if (walletName === "phantom" && isEvm(chain) && !(await phantomServerAnswers(mode.widget.page)))
    return matrix.untested(name, "send reaches the review", "Phantom's server does not answer from here");
  // Closes the review instead of confirming it, so nothing is ever signed
  await matrix.check(name, "send reaches the review", async () => {
    await send.fill({ amount: (gas / 10).toFixed(6) });
    await expect(await send.settledButton()).toHaveText("Review");
    const fee = await send.reviewedFee();
    // Tron is free while the daily bandwidth lasts, and Hyperliquid always
    expect(fee).toMatch(chain === Chain.Tron || chain === Chain.Hype ? /\d|Free/ : /\d/);
    if (isEvm(chain)) {
      // Networks differ by far more than this, so a fee read from another one stands out
      const ratio = Number(fee.split(" ")[0]) / (await transferFee(chain, address));
      expect(ratio, `${fee} against the usual fee of ${name}`).toBeGreaterThan(0.25);
      expect(ratio, `${fee} against the usual fee of ${name}`).toBeLessThan(4);
    }
    return `fee ${fee}`;
  });
}
