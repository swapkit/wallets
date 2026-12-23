import { afterAll, describe, expect, test } from "bun:test";

import "./setup-dom";

import { AssetValue, Chain, WalletOption } from "@swapkit/helpers";
import React from "react";
import { createRoot } from "react-dom/client";
import { WidgetModesContext } from "../components/widget-modes-context";
import { useModalStore } from "../hooks/use-modal";
import { SwapKitQueryClientProvider } from "../lib/query-client";
import { DEFAULT_WIDGET_MODES } from "../lib/widget-modes";
import { useSwapKitStore } from "../swapkit-context";
import { SwapKitWalletDrawer } from "../swapkit-wallet-drawer";

const SENDER = "0x1111111111111111111111111111111111111111";
const RECIPIENT = "0x2222222222222222222222222222222222222222";

const wait = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function clickByText(container: HTMLElement, text: string) {
  const element = Array.from(container.querySelectorAll<HTMLElement>("button, [role='button']")).find((node) =>
    node.textContent?.includes(text),
  );
  expect(element).toBeDefined();
  element?.click();
}

afterAll(() => {
  useSwapKitStore.setState({ swapKit: null });
  useModalStore.setState({ modals: [] });
});

describe("SwapKitWalletDrawer", () => {
  test("keeps the send outcome on screen after the sending chain drops out of the balances", async () => {
    let wallets: Record<string, unknown> = {
      [Chain.Ethereum]: {
        address: SENDER,
        balance: [AssetValue.from({ chain: Chain.Ethereum, value: "2" })],
        chain: Chain.Ethereum,
        walletType: WalletOption.KEYSTORE,
      },
    };

    useSwapKitStore.setState({
      swapKit: {
        estimateTransactionFee: async () => AssetValue.from({ chain: Chain.Ethereum, value: "0.001" }),
        getAddress: () => SENDER,
        getAllWallets: () => wallets,
        getWallet: (chain: string) => wallets[chain],
        transfer: async () => "0xhash",
        validateAddress: () => true,
      } as never,
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    root.render(
      React.createElement(
        SwapKitQueryClientProvider,
        null,
        React.createElement(
          WidgetModesContext.Provider,
          { value: { modes: DEFAULT_WIDGET_MODES, openLimitForm: () => {}, walletEnabled: true } },
          React.createElement(SwapKitWalletDrawer),
        ),
      ),
    );
    await wait();

    clickByText(document.body, "Ethereum");
    await wait();
    clickByText(document.body, "Send");
    await wait();

    typeInto(document.body.querySelector<HTMLInputElement>('input[inputmode="decimal"]') as HTMLInputElement, "1");
    typeInto(
      document.body.querySelector<HTMLInputElement>('input[placeholder="Address"]') as HTMLInputElement,
      RECIPIENT,
    );
    await wait(800);

    const review = Array.from(document.body.querySelectorAll("button")).find(
      (button) => button.textContent === "Review",
    );
    expect(review?.disabled).toBe(false);
    review?.click();
    await wait();
    useModalStore.getState().modals.at(-1)?._promise.resolve({ confirmed: true, data: undefined });
    await wait();

    expect(document.body.textContent).toContain("Payment sent");
    expect(document.body.textContent).toContain("1 ETH");

    wallets = {};
    useSwapKitStore.getState().incrementWalletRefreshKey();
    await wait();

    expect(document.body.textContent).toContain("Payment sent");
    expect(document.body.textContent).toContain("1 ETH");

    root.unmount();
    container.remove();
  });
});
