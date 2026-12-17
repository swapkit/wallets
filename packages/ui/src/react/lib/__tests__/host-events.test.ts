import { describe, expect, test } from "bun:test";
import { AssetValue, Chain, ChainId } from "@swapkit/helpers";
import type { TransactionRecord, TransactionStatus } from "../../stores/transaction-history-store";
import type { BalanceDetails } from "../../types";
import { getTransactionStatusChanges, toBalances, toTxStatusDetail } from "../host-events";

const record = (
  hash: string,
  status: TransactionStatus,
  overrides: Partial<TransactionRecord> = {},
): TransactionRecord => ({
  buyAsset: "ETH.ETH",
  chainId: ChainId.Bitcoin,
  hash,
  id: `${hash}-${ChainId.Bitcoin}`,
  sellAmount: "0.1",
  sellAsset: "BTC.BTC",
  status,
  timestamp: 1,
  type: "swap",
  ...overrides,
});

const ids = (records: TransactionRecord[]) => records.map((tx) => tx.id);

describe("getTransactionStatusChanges", () => {
  test("emits pending transactions on mount and does not replay finished history", () => {
    const history = [record("a", "pending"), record("b", "completed"), record("c", "failed")];

    expect(ids(getTransactionStatusChanges(null, history))).toEqual([record("a", "pending").id]);
  });

  test("emits a newly added pending transaction once", () => {
    const before = [record("b", "completed")];
    const after = [record("a", "pending"), ...before];

    expect(ids(getTransactionStatusChanges(before, after))).toEqual([record("a", "pending").id]);
    expect(getTransactionStatusChanges(after, [...after])).toEqual([]);
  });

  test("emits a status change once", () => {
    const pending = [record("a", "pending"), record("b", "completed")];
    const completed = [record("a", "completed"), record("b", "completed")];

    expect(getTransactionStatusChanges(pending, completed).map((tx) => tx.status)).toEqual(["completed"]);
    expect(
      getTransactionStatusChanges(
        completed,
        completed.map((tx) => ({ ...tx, checkCount: 2 })),
      ),
    ).toEqual([]);
  });

  test("ignores records that appear already finished", () => {
    expect(getTransactionStatusChanges([], [record("a", "completed")])).toEqual([]);
  });
});

describe("toTxStatusDetail", () => {
  test("keeps only the fields the record has", () => {
    const approval = record("a", "pending", { buyAsset: undefined, type: "approval" });

    expect(toTxStatusDetail(approval)).toEqual({
      chainId: ChainId.Bitcoin,
      hash: "a",
      id: approval.id,
      sellAmount: "0.1",
      sellAsset: "BTC.BTC",
      status: "pending",
      type: "approval",
    });
  });
});

describe("toBalances", () => {
  test("sends token-unit amounts with the wallet address, in a stable order", () => {
    const wallet = (chain: Chain, address: string) => ({ address, chain }) as BalanceDetails["wallet"];
    const detail = (chain: Chain, identifier: string, amount: string, address: string): BalanceDetails => ({
      balance: AssetValue.from({ asset: identifier, value: amount }),
      chain,
      identifier,
      wallet: wallet(chain, address),
    });
    const balances = new Map<Chain, BalanceDetails[]>([
      [Chain.Ethereum, [detail(Chain.Ethereum, "ETH.ETH", "1.5", "0xabc")]],
      [Chain.Bitcoin, [detail(Chain.Bitcoin, "BTC.BTC", "0.00012345", "bc1q")]],
    ]);

    expect(toBalances(balances)).toEqual([
      { address: "bc1q", amount: "0.00012345", chain: Chain.Bitcoin, identifier: "BTC.BTC" },
      { address: "0xabc", amount: "1.5", chain: Chain.Ethereum, identifier: "ETH.ETH" },
    ]);
  });
});
