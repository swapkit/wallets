import { Chain } from "@swapkit/helpers";
import { CHAIN_CATALOG, getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { canSendOnChain } from "../../../../packages/ui/src/react/modes/wallet/lib/send-validation";
import { requireApi } from "../../src/api";
import { addressesFromSeed } from "../../src/chains/addresses";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { Matrix } from "../../src/matrix";
import { BalanceLog } from "../../src/ui/balance-log";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { WalletName } from "../../src/wallets/launch";

const WALLETS: WalletName[] = ["keystore", "bitget", "okx", "metamask", "phantom", "trust", "keplr", "tronlink"];
// MetaMask only connects the networks it already has, and the widget cannot add them yet: API-4968
const NOT_IN_METAMASK: Chain[] = [
  Chain.Avalanche,
  Chain.Berachain,
  Chain.Gnosis,
  Chain.Hyperevm,
  Chain.Robinhood,
  Chain.XLayer,
];
const ALL_CHAINS = CHAIN_CATALOG.map(({ chain }) => chain);

test.beforeEach(async () => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode`, which bundles the widget first");
  await requireApi();
});
// A trace of dozens of chain screens weighs more than it helps: the matrix already names what failed
test.use({ newSeed: true, trace: "off", video: "off" });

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
        if (walletName === "metamask" && NOT_IN_METAMASK.includes(chain))
          matrix.untested(getChainName(chain), "connect", "MetaMask does not have this network by default");
        else await checkChain({ balances, chain, matrix, mode, own: own[chain] ?? [] });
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

      matrix.report();
      expect(matrix.failures).toEqual([]);
    });
  });
}

test.describe("a widget limited to some chains", () => {
  test.use({ walletName: "phantom" });

  // Picked under "Detected", the wallet still connects the rest
  test.fail("phantom connects only the chains the widget is limited to", async ({ widget }) => {
    const mode = new WalletMode(widget);
    await widget.openWalletMode([Chain.Solana]);
    await mode.connectAllChains();
    expect(await mode.hasChain("Solana")).toBe(true);
    expect(await mode.hasChain("Ethereum")).toBe(false);
  });
});

type ChainCheck = { balances: BalanceLog; chain: Chain; matrix: Matrix; mode: WalletMode; own: string[] };

async function checkChain({ balances, chain, matrix, mode, own }: ChainCheck) {
  const name = getChainName(chain);
  if (!(await matrix.check(name, "connect", () => mode.openChain(name)))) return;

  const address = await mode.shownAddress();
  // Every Starknet wallet deploys an account contract of its own, so the seed alone does not give the address
  if (chain === Chain.Starknet) matrix.untested(name, "address", "Cannot be derived from the seed");
  else {
    await matrix.check(name, "address", () => {
      expect(own.map((candidate) => candidate.toLowerCase())).toContain(address.toLowerCase());
      return Promise.resolve(own.includes(address) ? "" : "shown in lowercase, without its checksum");
    });
  }

  await matrix.check(name, "balance", async () => {
    const answer = await balances.of(chain, address);
    // The widget shows a failed request as an empty wallet
    expect(answer.status, "status of the balance request").toBe(200);
    // It also shows 0 until the balance arrives
    await expect.poll(() => mode.shownBalance()).toBe(answer.gas);
  });

  const received = await matrix.check(name, "receive", async () => {
    await mode.drawer.getByRole("button", { exact: true, name: "Receive" }).click();
    await expect(mode.drawer.getByRole("img", { name: `QR code of your ${name} address` })).toBeVisible();
    await expect(mode.drawer.getByText(address, { exact: true })).toBeVisible();
    await mode.drawer.getByRole("button", { name: "Back" }).click();
  });

  // A failure can leave its screen open, and the next check needs the chain's own
  if (!received) await mode.openChain(name);

  await matrix.check(name, "more actions", () => mode.moreActions());

  if (!canSendOnChain(chain)) return matrix.untested(name, "send is blocked", "The widget has no sends on this chain");
  await matrix.check(name, "send is blocked", async () => {
    await mode.drawer.getByRole("button", { exact: true, name: "Send" }).click();
    const send = new SendForm(mode.widget);
    await send.fill({ amount: "1", recipient: "not an address!" });
    await expect(mode.drawer.getByRole("button", { name: "Check the address" })).toBeDisabled();

    await send.fill({ amount: "1", recipient: address });
    await expect(mode.drawer.getByText(`${name} address`, { exact: true })).toBeVisible();
    await expect(send.continueButton).toHaveText(/^Not enough /);
    await expect(send.continueButton).toBeDisabled();
  });
}
