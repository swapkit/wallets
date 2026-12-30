import { parseUnits } from "ethers";

export type DeviceReview = { fee: bigint; outputs: { address: string; amount: bigint }[] };

const zats = (amount: string) => parseUnits(amount, 8);

export function readReview(screens: string[]): DeviceReview {
  const outputs: DeviceReview["outputs"] = [];
  let fee: bigint | undefined;
  for (const screen of screens) {
    const [, position, field, value = ""] = /^Output #(\d+) (amount|address) (.+)$/.exec(screen) ?? [];
    const [, feeValue] = /^Fees ([\d.]+) ZEC$/.exec(screen) ?? [];
    if (feeValue) fee = zats(feeValue);
    if (!position) continue;
    const output = outputs[Number(position) - 1] ?? { address: "", amount: 0n };
    outputs[Number(position) - 1] = output;
    if (field === "amount") output.amount = zats(value.replace(/ ZEC$/, ""));
    // A long address takes several lines
    else output.address += value.replaceAll(" ", "");
  }
  if (fee === undefined || outputs.length === 0) throw new Error(`Unknown Ledger review: ${screens.join(" | ")}`);
  return { fee, outputs };
}
