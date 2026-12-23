import type { AleoWallet } from "@swapkit/toolboxes/aleo";

type AleoRecord = Awaited<ReturnType<AleoWallet["getRecords"]>>[number];
type RecordBalance = Pick<AleoRecord, "microcredits" | "spent">;

const FEE_RECORD_MICROCREDITS = 10_000n;
const MIN_FEE_RECORD_MICROCREDITS = 5_000n;
// The SDK keeps a 0.01 ALEO fee record, and credits.aleo/split burns another 0.01 to create it
export const ALEO_UNSHIELD_RESERVE_MICROCREDITS = 2n * FEE_RECORD_MICROCREDITS;

const getUnspentAmounts = (records: readonly RecordBalance[]) =>
  records.flatMap(({ microcredits, spent }) => (spent ? [] : [microcredits]));

// The SDK moves the largest record: whole when another one can pay the fee, or split first when none can
export function getPlannedUnshieldAmount(records: readonly RecordBalance[]) {
  const [largest = 0n, ...others] = getUnspentAmounts(records).sort((a, b) => (a < b ? 1 : -1));
  if (others.some((amount) => amount >= MIN_FEE_RECORD_MICROCREDITS)) return largest;
  return largest > ALEO_UNSHIELD_RESERVE_MICROCREDITS ? largest - ALEO_UNSHIELD_RESERVE_MICROCREDITS : 0n;
}

// A split leaves its fee record and the part to move, which can be the smaller of the two
export function getResumedUnshieldAmount(records: readonly RecordBalance[]) {
  const amounts = getUnspentAmounts(records);
  const feeIndex = amounts.indexOf(FEE_RECORD_MICROCREDITS);
  if (amounts.length === 2 && feeIndex >= 0) return amounts[1 - feeIndex] ?? 0n;
  return getPlannedUnshieldAmount(records);
}
