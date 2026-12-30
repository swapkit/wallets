import { Chain } from "@swapkit/helpers";
import { formatUnits } from "ethers";
import { CHAIN_CATALOG, getChainName } from "../../../../packages/ui/src/react/lib/chain-catalog";
import { requireApi } from "../../src/api";
import { readHolding } from "../../src/balances";
import { secondAccount } from "../../src/chains/recipients";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { Matrix } from "../../src/matrix";
import { SEND_AMOUNTS, type SendChain, TOKEN_SENDS } from "../../src/needed-funds";
import { checkFee, type RealSend, SETTLED, sendAndCheck, submit } from "../../src/real-send";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { WalletName } from "../../src/wallets/launch";

const mainCoins = (...chains: SendChain[]): RealSend[] =>
  chains.map((chain) => ({ chain, sent: SEND_AMOUNTS[chain].sent }));

const WALLETS: { sends: RealSend[]; walletName: WalletName }[] = [
  // First, because it is what funds the TON account of OKX
  {
    sends: [
      ...mainCoins(...(Object.keys(SEND_AMOUNTS) as SendChain[]).filter((chain) => chain !== Chain.Starknet)),
      ...TOKEN_SENDS,
    ],
    walletName: "keystore",
  },
  {
    sends: [
      ...mainCoins(Chain.Base, Chain.Solana, Chain.Tron, Chain.Sui, Chain.Starknet),
      // What the keystore sent it above is all it has
      { chain: Chain.Ton, needed: "0.15", sent: "0.1" },
      { chain: Chain.Bitcoin, needed: "0.00006", sent: "0.00004" },
    ],
    walletName: "okx",
  },
  {
    sends: [
      ...mainCoins(Chain.Base, Chain.Solana, Chain.Tron, Chain.Sui),
      // The keystore already opened the account it sends to
      { chain: Chain.Ripple, needed: "1.5", sent: "0.1" },
      { chain: Chain.Ton, needed: "0.15", sent: "0.1" },
    ],
    walletName: "bitget",
  },
  { sends: mainCoins(Chain.Ethereum, Chain.Base), walletName: "coinbase" },
  { sends: mainCoins(Chain.BinanceSmartChain, Chain.Solana, Chain.Bitcoin), walletName: "trust" },
  { sends: mainCoins(Chain.Ethereum, Chain.Solana), walletName: "metamask" },
  { sends: mainCoins(Chain.Cosmos, Chain.THORChain), walletName: "keplr" },
  { sends: mainCoins(Chain.Tron), walletName: "tronlink" },
];
// Their sends above leave something in the second account
const MAX_CHAINS = [Chain.Avalanche, Chain.Dogecoin, Chain.Solana] as const;

const chosen = process.env.E2E_CHAINS?.split(",");
const isChosen = (chain: Chain) => !chosen || chosen.includes(chain);

test.beforeEach(async () => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode:send`, which bundles the widget first");
  await requireApi();
});
test.use({ trace: "off" });

for (const { sends, walletName } of WALLETS) {
  test.describe(walletName, () => {
    test.use({ walletName });

    test(`${walletName} sends on every chain it supports`, { tag: "@funds" }, async ({ widget }) => {
      test.setTimeout(3 * 60 * 60_000);
      const wanted = sends.filter(({ chain }) => isChosen(chain));
      test.info().skip(wanted.length === 0, "None of E2E_CHAINS");
      const matrix = new Matrix(walletName, "real sends");
      const mode = new WalletMode(widget);
      // OKX takes a while to have its TON account, and connecting every chain gives it that time
      const chains = walletName === "okx" ? CHAIN_CATALOG : wanted;
      await widget.openWalletMode([...new Set(chains.map(({ chain }) => chain))]);
      if (walletName === "okx") await widget.page.waitForTimeout(60_000);
      await mode.connectAllChains();

      // Two sends of a chain at once would mix their balances
      const settling = new Map<Chain, Promise<unknown>>();
      for (const send of wanted) {
        await settling.get(send.chain);
        const { settled } = await sendAndCheck(send, { matrix, mode, walletName });
        settling.set(send.chain, settled);
      }
      await Promise.all(settling.values());

      await matrix.report();
      expect(matrix.failures).toEqual([]);
      test
        .info()
        .skip(
          !matrix.rows.some(({ feature, status }) => feature === "sends" && status === "pass"),
          "Nothing could be sent, see its table",
        );
    });
  });
}

test("keystore empties its second account with Max", { tag: "@funds" }, async ({ widget }) => {
  test.setTimeout(2 * 60 * 60_000);
  const chains = MAX_CHAINS.filter(isChosen);
  test.info().skip(chains.length === 0, "None of E2E_CHAINS");
  const matrix = new Matrix("keystore", "Max");
  const mode = new WalletMode(widget);
  await widget.openWalletMode([...chains], { addressPath: true });
  await mode.connectAllChains();

  for (const chain of chains) {
    const name = getChainName(chain);
    const asset = `${chain}.${chain}`;
    await matrix.check(name, "sends all", async () => {
      await mode.openChain(name);
      const first = await mode.shownAddress();
      const { address: second } = await mode.switchToNextAccount();
      expect(second).toBe(secondAccount(chain, widget.wallet.seedPhrase()));
      const [held, before] = await Promise.all([readHolding(asset, second), readHolding(asset, first)]);
      const total = Number(formatUnits(held.base, held.decimal));
      await expect.poll(() => mode.shownBalance()).toBeCloseTo(total, 4);

      const send = new SendForm(widget);
      await mode.drawer.getByRole("button", { exact: true, name: "Send" }).click();
      await send.fillMax(first);
      const { amount, fee, link } = await submit(mode, send, { chain, recipient: first, sender: second });

      const arrived = async () => (await readHolding(asset, first)).base - before.base;
      await expect.poll(arrived, SETTLED).toBeGreaterThan(0n);
      const received = await arrived();
      expect(Number(formatUnits(received, held.decimal)), "received against the review").toBeCloseTo(Number(amount), 6);
      let left = held.base;
      // What stays is at most the part of the fee that the network gave back
      await expect
        .poll(async () => {
          left = (await readHolding(asset, second)).base;
          return Number(formatUnits(left, held.decimal));
        }, SETTLED)
        .toBeLessThan(fee ?? 0);
      await checkFee({
        chain,
        matrix,
        paid: () => Promise.resolve(held.base - received - left),
        row: name,
        shown: fee,
        unit: held.decimal,
        walletName: "keystore",
      });
      return link;
    });
  }

  await matrix.report();
  expect(matrix.failures).toEqual([]);
});
