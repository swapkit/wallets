"use client";

import type { AssetValue, Chain, FeeOption, GenericTransferParams } from "@swapkit/helpers";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDebouncedEffect } from "../../../hooks/use-debounced-effect";
import { useSwapKit } from "../../../swapkit-context";

type FeeEstimates = Partial<Record<FeeOption, AssetValue | null>>;

type DebounceOptions = { delay: number; runImmediately: boolean };

const ADDRESS_DEBOUNCE: DebounceOptions = { delay: 300, runImmediately: false };
const ESTIMATE_DEBOUNCE: DebounceOptions = { delay: 400, runImmediately: false };
const ESTIMATE_TIMEOUT_MS = 20_000;

function useDebouncedRequest<Request, Value>({
  request,
  run,
  fallback,
  debounce,
  isSameRequest = Object.is,
}: {
  request: Request | null;
  run: (request: Request) => Value | Promise<Value>;
  fallback: (request: Request) => Value;
  debounce: DebounceOptions;
  isSameRequest?: (settled: Request, current: Request) => boolean;
}) {
  const [result, setResult] = useState<{ request: Request; value: Value } | null>(null);
  const latestRequest = useRef(request);

  useEffect(() => {
    latestRequest.current = request;
  }, [request]);

  useDebouncedEffect(
    () => {
      if (!request) return;
      const settle = (value: Value) => {
        if (latestRequest.current === request) setResult({ request, value });
      };
      Promise.resolve()
        .then(() => run(request))
        .then(settle, () => settle(fallback(request)));
    },
    [request],
    debounce,
  );

  const isSettled = !!request && !!result && isSameRequest(result.request, request);
  return { isSettled, value: result?.value };
}

type AddressRequest = { address: string; chain: Chain };

const isSameAddress = (settled: AddressRequest, current: AddressRequest) =>
  settled.address === current.address && settled.chain === current.chain;

export function useAddressValidation(chain: Chain, address: string) {
  const { swapKit } = useSwapKit();
  const request = useMemo(() => (address && swapKit ? { address, chain, swapKit } : null), [address, chain, swapKit]);
  const { isSettled, value } = useDebouncedRequest({
    debounce: ADDRESS_DEBOUNCE,
    fallback: () => false,
    isSameRequest: isSameAddress,
    request,
    run: ({ swapKit: client, ...params }) => client.validateAddress(params),
  });

  return isSettled ? (value ?? null) : null;
}

async function estimateWithTimeout<T>(estimate: () => T | Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ESTIMATE_TIMEOUT_MS);
  });
  const result = Promise.resolve()
    .then(estimate)
    .catch(() => null);
  try {
    return await Promise.race([result, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function useFeeEstimates({
  balance,
  amount,
  feeOptions,
  recipient,
  sender,
  sweep,
}: {
  balance: AssetValue | null;
  amount: string;
  feeOptions: readonly FeeOption[];
  recipient: string;
  sender: string;
  sweep: boolean;
}) {
  const { swapKit } = useSwapKit();
  const request = useMemo(
    () =>
      swapKit && balance?.gt(0) && sender ? { amount, balance, feeOptions, recipient, sender, swapKit, sweep } : null,
    [amount, balance, feeOptions, recipient, sender, swapKit, sweep],
  );
  const { isSettled, value } = useDebouncedRequest({
    debounce: ESTIMATE_DEBOUNCE,
    fallback: ({ feeOptions: options }): FeeEstimates =>
      Object.fromEntries(options.map((feeOptionKey) => [feeOptionKey, null])),
    request,
    run: async ({ swapKit: client, balance: asset, ...current }) => {
      const params: GenericTransferParams & { sender: string } = {
        assetValue: asset.set(current.amount || asset.getValue("string")),
        recipient: current.recipient,
        sender: current.sender,
        ...(current.sweep && { sweep: true }),
      };
      const entries = await Promise.all(
        current.feeOptions.map(async (feeOptionKey) => {
          const fee = await estimateWithTimeout(() =>
            client.estimateTransactionFee({ feeOptionKey, params, type: "transfer" }),
          );
          return [feeOptionKey, fee] as const;
        }),
      );
      return Object.fromEntries(entries) as FeeEstimates;
    },
  });

  if (!request) return { estimates: {} as FeeEstimates, isEstimating: false };
  return { estimates: value ?? {}, isEstimating: !isSettled };
}
