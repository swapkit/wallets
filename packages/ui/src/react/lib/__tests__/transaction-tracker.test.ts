import { afterEach, describe, expect, type Mock, mock, spyOn, test } from "bun:test";
import { Chain, ChainId } from "@swapkit/helpers";
import { SwapKitApi } from "@swapkit/helpers/api";
import type { SwapKitClient } from "../../../swapkit-types";
import { useTransactionHistoryStore } from "../../stores/transaction-history-store";
import { useSwapKitStore } from "../../swapkit-context";
import { startTransactionTracking } from "../transaction-tracker";

const waitFor = async (condition: () => boolean) => {
  for (let attempt = 0; attempt < 50 && !condition(); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

describe("startTransactionTracking", () => {
  let spies: Mock<(...args: never[]) => unknown>[] = [];
  let stops: (() => void)[] = [];

  afterEach(() => {
    for (const stop of stops) stop();
    for (const spy of spies) spy.mockRestore();
    stops = [];
    spies = [];
    useTransactionHistoryStore.getState().clearHistory();
  });

  test("shares one polling loop between callers and marks completed transactions", async () => {
    const trackerSpy = spyOn(SwapKitApi, "getTrackerDetails").mockResolvedValue({
      legs: [],
      status: "completed",
    } as unknown as Awaited<ReturnType<typeof SwapKitApi.getTrackerDetails>>);
    const setIntervalSpy = spyOn(globalThis, "setInterval");
    const clearIntervalSpy = spyOn(globalThis, "clearInterval");
    spies = [trackerSpy, setIntervalSpy, clearIntervalSpy];

    useTransactionHistoryStore
      .getState()
      .addTransaction({ chainId: ChainId.Ethereum, hash: "0xabc", status: "pending", type: "swap" });

    const stopFirst = startTransactionTracking();
    const stopSecond = startTransactionTracking();
    stops = [stopFirst, stopSecond];

    const isCompleted = () => useTransactionHistoryStore.getState().transactions[0]?.status === "completed";
    await waitFor(isCompleted);

    expect(isCompleted()).toBe(true);
    expect(trackerSpy).toHaveBeenCalledTimes(1);
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    stopFirst();
    expect(clearIntervalSpy).not.toHaveBeenCalled();
    stopSecond();
    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
  });

  test("stores when the estimate runs out and clears it when the swap completes", async () => {
    const trackerSpy = spyOn(SwapKitApi, "getTrackerDetails").mockResolvedValue({
      legs: [],
      status: "swapping",
      transient: { estimatedTimeToComplete: 240 },
    } as unknown as Awaited<ReturnType<typeof SwapKitApi.getTrackerDetails>>);
    spies = [trackerSpy];

    const history = useTransactionHistoryStore.getState();
    const getTransaction = () => useTransactionHistoryStore.getState().transactions[0];

    history.addTransaction({ chainId: ChainId.Ethereum, hash: "0x123", status: "pending", type: "swap" });
    stops = [startTransactionTracking()];
    await waitFor(() => getTransaction()?.checkCount === 1);

    const { estimatedCompletionAt, id = "", lastCheckedAt = 0 } = getTransaction() ?? {};
    expect(estimatedCompletionAt).toBe(lastCheckedAt + 240_000);

    trackerSpy.mockResolvedValue({
      legs: [],
      status: "completed",
      transient: { estimatedTimeToComplete: 240 },
    } as unknown as Awaited<ReturnType<typeof SwapKitApi.getTrackerDetails>>);
    history.updateTransaction(id, { nextCheckAt: 0 });
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => getTransaction()?.status === "completed");

    expect(getTransaction()?.status).toBe("completed");
    expect(getTransaction()?.estimatedCompletionAt).toBeUndefined();
  });

  test("restarts the countdown only when the estimate changes", async () => {
    const respondWith = (estimatedTimeToComplete: number) =>
      ({ legs: [], status: "swapping", transient: { estimatedTimeToComplete } }) as unknown as Awaited<
        ReturnType<typeof SwapKitApi.getTrackerDetails>
      >;
    const trackerSpy = spyOn(SwapKitApi, "getTrackerDetails").mockResolvedValue(respondWith(43));
    spies = [trackerSpy];

    const history = useTransactionHistoryStore.getState();
    const getTransaction = () => useTransactionHistoryStore.getState().transactions[0];
    const pollAgain = async (checkCount: number) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      history.updateTransaction(getTransaction()?.id ?? "", { nextCheckAt: 0 });
      window.dispatchEvent(new Event("focus"));
      await waitFor(() => getTransaction()?.checkCount === checkCount);
      expect(getTransaction()?.checkCount).toBe(checkCount);
    };

    history.addTransaction({ chainId: ChainId.Avalanche, hash: "0x456", status: "pending", type: "swap" });
    stops = [startTransactionTracking()];
    await waitFor(() => getTransaction()?.checkCount === 1);
    const firstCompletionAt = getTransaction()?.estimatedCompletionAt;
    expect(firstCompletionAt).toBeDefined();

    await pollAgain(2);
    expect(getTransaction()?.estimatedCompletionAt).toBe(firstCompletionAt);

    trackerSpy.mockResolvedValue(respondWith(13));
    await pollAgain(3);
    expect(getTransaction()?.estimatedCompletionAt).toBe((getTransaction()?.lastCheckedAt ?? 0) + 13_000);
  });

  test("reloads the sell and buy chain balances when a swap completes", async () => {
    const trackerSpy = spyOn(SwapKitApi, "getTrackerDetails").mockResolvedValue({
      legs: [],
      status: "completed",
    } as unknown as Awaited<ReturnType<typeof SwapKitApi.getTrackerDetails>>);
    spies = [trackerSpy];

    const getWalletWithBalance = mock(async (_chain: Chain) => ({}));
    const swapKit = { getWallet: () => ({}), getWalletWithBalance } as unknown as SwapKitClient;
    useSwapKitStore.getState().setSwapKit(swapKit);

    useTransactionHistoryStore
      .getState()
      .addTransaction({
        buyAsset: "BTC.BTC",
        chainId: ChainId.Ethereum,
        hash: "0xdef",
        sellAsset: "ETH.ETH",
        status: "pending",
        type: "swap",
      });
    stops = [startTransactionTracking()];

    await waitFor(() => getWalletWithBalance.mock.calls.length === 2);

    expect(getWalletWithBalance.mock.calls.map(([chain]) => chain)).toEqual([Chain.Ethereum, Chain.Bitcoin]);
    useSwapKitStore.getState().setSwapKit(null);
  });
});
