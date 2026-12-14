import { afterAll, describe, expect, test } from "bun:test";

import "../../../../__tests__/setup-dom";

import { Chain } from "@swapkit/helpers";
import React from "react";
import { createRoot } from "react-dom/client";
import { SwapKitQueryClientProvider } from "../../../../lib/query-client";
import { useSwapKitStore } from "../../../../swapkit-context";
import { useAddressValidation } from "../use-send-estimates";

type Pending = { address: string; resolve: (valid: boolean) => void; reject: (error: Error) => void };

function createClient() {
  const pending: Pending[] = [];
  const client = {
    validateAddress: ({ address }: { address: string }) =>
      new Promise<boolean>((resolve, reject) => {
        pending.push({ address, reject, resolve });
      }),
  };
  const take = (address: string) => {
    const request = pending.find((entry) => entry.address === address);
    if (!request) throw new Error(`No validation request for ${address}`);
    return request;
  };
  return { client, pending, take };
}

const wait = (ms = 400) => new Promise((resolve) => setTimeout(resolve, ms));

function renderProbe() {
  const result: { current: boolean | null | undefined } = { current: undefined };

  function Probe({ address }: { address: string }) {
    result.current = useAddressValidation(Chain.Ethereum, address);
    return null;
  }

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  return {
    cleanup: () => {
      root.unmount();
      container.remove();
    },
    render: (address: string) =>
      root.render(React.createElement(SwapKitQueryClientProvider, null, React.createElement(Probe, { address }))),
    result,
  };
}

afterAll(() => {
  useSwapKitStore.setState({ swapKit: null });
});

describe("useAddressValidation", () => {
  test("ignores an earlier address whose request rejects after the current one settled", async () => {
    const { client, take } = createClient();
    useSwapKitStore.setState({ swapKit: client as never });
    const { cleanup, render, result } = renderProbe();

    render("address-a");
    await wait();
    render("address-b");
    await wait();

    take("address-b").resolve(true);
    await wait(0);
    expect(result.current).toBe(true);

    take("address-a").reject(new Error("timeout"));
    await wait(0);
    expect(result.current).toBe(true);

    cleanup();
  });

  test("ignores an earlier address whose request resolves after the current one settled", async () => {
    const { client, take } = createClient();
    useSwapKitStore.setState({ swapKit: client as never });
    const { cleanup, render, result } = renderProbe();

    render("address-a");
    await wait();
    render("address-b");
    await wait();

    take("address-b").reject(new Error("invalid"));
    await wait(0);
    take("address-a").resolve(true);
    await wait(0);
    expect(result.current).toBe(false);

    cleanup();
  });

  test("ignores a request from the previous client after the client changes", async () => {
    const previous = createClient();
    const next = createClient();
    useSwapKitStore.setState({ swapKit: previous.client as never });
    const { cleanup, render, result } = renderProbe();

    render("address-a");
    await wait();
    useSwapKitStore.setState({ swapKit: next.client as never });
    await wait();

    next.take("address-a").resolve(true);
    await wait(0);
    previous.take("address-a").resolve(false);
    await wait(0);
    expect(result.current).toBe(true);

    cleanup();
  });
});
