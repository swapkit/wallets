import { Chain, getChainConfig, type UTXOChain, UTXOChains } from "@swapkit/helpers";
import { formatUnits, parseUnits } from "ethers";
import { getChainName } from "../../../packages/ui/src/react/lib/chain-catalog";
import { readHolding } from "./balances";
import { isEvm, waitForSuccessfulTransaction } from "./chains/evm";
import { recipientOf } from "./chains/recipients";
import { expect } from "./fixtures";
import { reportTransaction } from "./links";
import type { Matrix } from "./matrix";
import { SEND_AMOUNTS, type SendChain } from "./needed-funds";
import { approveInPopup } from "./popup";
import { SendForm } from "./ui/send";
import type { WalletMode } from "./ui/wallet-mode";
import type { WalletName } from "./wallets/launch";

export type RealSend = { asset?: string; chain: SendChain; maxFeeUsd?: number; needed?: string; sent: string };

// What the first deposit of an account leaves out of the balance the API gives, in the network's coin
const RESERVED: Partial<Record<Chain, string>> = { [Chain.Quantus]: "0.001", [Chain.Stellar]: "1" };
// On TON the recipient pays a small fee to receive
const MAX_RECEIVING_FEE: Partial<Record<Chain, string>> = { [Chain.Ton]: "0.0005" };
// Their windows only have a link to the raw data
const HIDES_AMOUNT: Partial<Record<WalletName, Chain[]>> = {
  bitget: [Chain.Ripple, Chain.Solana, Chain.Sui, Chain.Tron],
};
// A Bitcoin block can take over half an hour
export const SETTLED = { intervals: [10_000, 20_000, 30_000, 60_000], timeout: 45 * 60_000 };
// Scammers send dust from lookalike addresses seconds after a real send
const isExactButForDust = (moved: bigint, units: bigint, receivingFee: bigint) =>
  moved >= units - receivingFee && moved - units <= units / 1000n;

const gasAsset = (chain: Chain) => `${chain}.${getChainConfig(chain).nativeCurrency}`;

// Sends once and resolves when the widget says so. `settled` ends when the network has been checked too
export async function sendAndCheck(
  { asset, chain, maxFeeUsd, sent, needed = asset ? sent : String(SEND_AMOUNTS[chain].needed) }: RealSend,
  { matrix, mode, walletName }: { matrix: Matrix; mode: WalletMode; walletName: WalletName },
) {
  const gas = gasAsset(chain);
  const identifier = asset ?? gas;
  const ticker = identifier.split(".")[1]?.split("-")[0] ?? "";
  const row = asset ? `${ticker} on ${getChainName(chain)}` : getChainName(chain);
  const nothingToSettle = { settled: Promise.resolve() };

  const prepared = await matrix.value(row, "balance", async () => {
    await mode.openChain(getChainName(chain));
    const sender = await mode.shownAddress();
    const recipient = recipientOf({ chain, phrase: mode.widget.wallet.seedPhrase(), sender, walletName });
    const [held, gasHeld, received] = await Promise.all([
      readHolding(identifier, sender),
      readHolding(gas, sender),
      readHolding(identifier, recipient),
    ]);
    return { gasHeld, held, received, recipient, sender };
  });
  if (!prepared) return nothingToSettle;

  const { gasHeld, held, received, recipient, sender } = prepared;
  if (held.base === 0n || held.base < parseUnits(needed, held.decimal)) {
    matrix.untested(row, "sends", `Missing funds: ${sender} holds ${formatUnits(held.base, held.decimal)} ${ticker}`);
    return nothingToSettle;
  }

  const done = await matrix.value(row, "sends", async () => {
    const send = new SendForm(mode.widget);
    await mode.drawer.getByRole("button", { exact: true, name: "Send" }).click();
    if (asset) await send.chooseToken(ticker);
    await send.fill({ amount: sent, recipient });
    return submit(mode, send, { amount: sent, chain, maxFeeUsd, recipient, sender });
  });
  if (!done) return nothingToSettle;

  const { fee, windows } = done;
  if (HIDES_AMOUNT[walletName]?.includes(chain))
    matrix.untested(row, "wallet shows it", "The wallet asks to sign without showing the amount");
  else if (walletName !== "keystore")
    await matrix.check(row, "wallet shows it", () => {
      // OKX shows a TON payment as one number, with the fee added
      const addedFee = chain === Chain.Ton ? (fee ?? 0) : 0;
      const missing = missingInWindow(windows, { addedFee, amount: sent, recipient });
      expect(missing, "not in the wallet's window").not.toContain("amount");
      return Promise.resolve(missing.includes("recipient") ? "The recipient was not found in the wallet's window" : "");
    });

  const units = parseUnits(sent, held.decimal);
  const dropOf = async (id: string, before: bigint) => before - (await readHolding(id, sender)).base;

  const settle = async () => {
    const isOwn = recipient === sender;
    if (isOwn) matrix.untested(row, "arrives", "It sends to itself here, so only the fee is seen");
    else
      await matrix.check(row, "arrives", async () => {
        const reserved = received.base === 0n && !asset ? parseUnits(RESERVED[chain] ?? "0", held.decimal) : 0n;
        const receivingFee = asset ? 0n : parseUnits(MAX_RECEIVING_FEE[chain] ?? "0", held.decimal);
        const expected = units - reserved;
        let arrived = 0n;
        await expect
          .poll(async () => {
            arrived = (await readHolding(identifier, recipient)).base - received.base;
            return arrived >= expected - receivingFee;
          }, SETTLED)
          .toBe(true);
        expect(isExactButForDust(arrived, expected, receivingFee), `expected ${expected}, arrived ${arrived}`).toBe(
          true,
        );
      });
    if (asset)
      await matrix.check(row, "only the amount leaves", () =>
        expect.poll(() => dropOf(identifier, held.base), SETTLED).toBe(isOwn ? 0n : units),
      );
    await checkFee({
      chain,
      dust: asset || isOwn ? 0 : Number(sent) / 1000,
      matrix,
      paid: async () => (await dropOf(gas, gasHeld.base)) - (asset || isOwn ? 0n : units),
      row,
      shown: fee,
      unit: gasHeld.decimal,
      walletName,
    });
  };
  return { settled: settle().catch((error) => matrix.check(row, "fee", () => Promise.reject(error))) };
}

type FeeCheck = {
  chain: Chain;
  dust?: number;
  matrix: Matrix;
  paid: () => Promise<bigint>;
  row: string;
  shown: number | null;
  unit: number;
  walletName: WalletName;
};

export async function checkFee({ chain, dust = 0, matrix, paid, row, shown, unit, walletName }: FeeCheck) {
  const read = async () => Number(formatUnits(await paid(), unit));
  if (shown === null) return matrix.untested(row, "fee", `The widget shows no fee here. It paid ${await read()}`);
  // Trust pays the fee itself on BNB Chain
  if (walletName === "trust" && chain === Chain.BinanceSmartChain && (await read()) === 0)
    return matrix.untested(row, "fee", "The wallet paid it");

  const timeout = UTXOChains.includes(chain as UTXOChain) ? SETTLED.timeout : 10 * 60_000;
  let last = 0;
  // Bitcoin-like networks count the change only once it is confirmed
  const isClose = await expect
    .poll(
      async () => {
        last = await read();
        return last < 0 ? last >= -dust : last >= shown / 4 && last <= shown * 1.25;
      },
      { ...SETTLED, timeout },
    )
    .toBe(true)
    .then(() => true)
    .catch(() => false);
  const both = `shown ${shown}, paid ${last}`;
  if (isClose && last < 0) return matrix.untested(row, "fee", `${both}: dust from someone else hides it`);
  await matrix.check(row, "fee", () => {
    expect(isClose, both).toBe(true);
    return Promise.resolve(both);
  });
}

// Confirms in the widget and in the wallet, and returns the link, the fee shown and what the wallet's windows said
export async function submit(
  mode: WalletMode,
  send: SendForm,
  {
    amount,
    chain,
    maxFeeUsd,
    recipient,
    sender,
  }: { amount?: string; chain: Chain; maxFeeUsd?: number; recipient: string; sender: string },
) {
  const windows: string[] = [];
  const reviewed = await Promise.race([
    send.confirm({ amount, maxFeeUsd, recipient }),
    approveEveryWindow(mode, windows),
  ]);
  const explorer = send.screen.getByRole("link");
  await expect(explorer, `no link in: ${await send.screen.textContent()}`).toBeVisible();
  const link = (await explorer.getAttribute("href")) ?? "";
  reportTransaction(link);
  if (isEvm(chain)) {
    const { from, status } = await waitForSuccessfulTransaction(chain, link.split("/").at(-1) ?? "");
    expect({ from: from.toLowerCase(), status }).toEqual({ from: sender.toLowerCase(), status: 1 });
  }
  return { ...reviewed, link, windows };
}

// Presses through the wallet's windows, and says which one is left open if the send does not end in time
async function approveEveryWindow({ widget: { page, wallet } }: WalletMode, windows: string[]) {
  const { context, driver, extensionId } = wallet;
  if (!driver.transactionPopup) return new Promise<never>(() => {});
  // Trust can take minutes to process its own approval
  const deadline = Date.now() + 6 * 60_000;
  let lastSeen = "";
  while (Date.now() < deadline) {
    if (await page.getByText("Payment sent").isVisible()) return new Promise<never>(() => {});
    await approveInPopup(context, extensionId, { ...driver.transactionPopup, timeoutMs: 3000 }).then(
      ({ text }) => windows.push(text),
      (error: Error) => (lastSeen = error.message),
    );
  }
  throw new Error(`The send was not approved in time. ${lastSeen}`);
}

// Wallets shorten addresses, so its first and last four characters are enough
export function missingInWindow(
  windows: string[],
  { addedFee, amount, recipient }: { addedFee: number; amount: string; recipient: string },
) {
  const text = windows.join("\n").toLowerCase();
  const address = recipient.toLowerCase();
  const amounts = text.match(/\d[\d,]*(\.\d+)?/g) ?? [];
  const missing: string[] = [];
  const isAmount = (shown: number) => shown >= Number(amount) && shown <= Number(amount) + addedFee;
  if (!amounts.some((candidate) => isAmount(Number(candidate.replaceAll(",", ""))))) missing.push("amount");
  if (!(text.includes(address.slice(0, 4)) && text.includes(address.slice(-4)))) missing.push("recipient");
  return missing;
}
