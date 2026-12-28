import { afterAll, describe, expect, test } from "bun:test";

import "../../../../__tests__/setup-dom";

import { AssetValue, Chain, type GenericTransferParams } from "@swapkit/helpers";
import React from "react";
import { createRoot } from "react-dom/client";
import type { SendConfirmDetails } from "../../../../components/dialogs/send-confirm-dialog";
import { Sheet } from "../../../../components/ui/sheet";
import { useModalStore } from "../../../../hooks/use-modal";
import { SwapKitQueryClientProvider } from "../../../../lib/query-client";
import { useSwapKitStore } from "../../../../swapkit-context";
import type { BalanceDetails } from "../../../../types";
import { SendFlow } from "../send-flow";

const SENDER = "0x1111111111111111111111111111111111111111";
const RECIPIENT = "0x2222222222222222222222222222222222222222";

const eth = AssetValue.from({ chain: Chain.Ethereum, value: "2" });
const usdc = AssetValue.from({ asset: "ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", value: "100" });

const toDetails = (balance: AssetValue) => ({ balance }) as BalanceDetails;

const wait = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function amountInput(container: HTMLElement) {
  return container.querySelector<HTMLInputElement>('input[inputmode="decimal"]') as HTMLInputElement;
}

function findButton(container: HTMLElement, label: string) {
  return Array.from(container.querySelectorAll("button")).find((button) => button.textContent === label);
}

function mountSendFlow() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const render = (balances: AssetValue[]) =>
    root.render(
      React.createElement(
        SwapKitQueryClientProvider,
        null,
        React.createElement(
          Sheet,
          null,
          React.createElement(SendFlow, {
            address: SENDER,
            balances: balances.map(toDetails),
            chain: Chain.Ethereum,
            initialAsset: usdc.toString(),
            onExit: () => {},
            walletName: "Keystore",
            walletType: null,
          }),
        ),
      ),
    );
  const unmount = () => {
    root.unmount();
    container.remove();
  };
  return { container, render, unmount };
}

afterAll(() => {
  useSwapKitStore.setState({ swapKit: null });
  useModalStore.setState({ modals: [] });
});

describe("SendFlow", () => {
  test("keeps showing what was sent after the sent token drops out of the balances", async () => {
    useSwapKitStore.setState({
      swapKit: {
        estimateTransactionFee: async () => AssetValue.from({ chain: Chain.Ethereum, value: "0.001" }),
        getWallet: () => undefined,
        transfer: async () => "0xhash",
        validateAddress: () => true,
      } as never,
    });

    const { container, render, unmount } = mountSendFlow();

    render([eth, usdc]);
    await wait();

    typeInto(amountInput(container), "100");
    typeInto(container.querySelector<HTMLInputElement>('input[placeholder="Address"]') as HTMLInputElement, RECIPIENT);
    await wait(800);

    const review = findButton(container, "Review");
    expect(review?.disabled).toBe(false);
    review?.click();
    await wait();
    useModalStore.getState().modals.at(-1)?._promise.resolve({ confirmed: true, data: undefined });
    await wait();

    expect(container.textContent).toContain("Payment sent");
    expect(container.textContent).toContain("100 USDC");

    render([eth.set("1.999")]);
    await wait(800);

    expect(container.textContent).toContain("Payment sent");
    expect(container.textContent).toContain("100 USDC");
    expect(container.textContent).not.toContain("100 ETH");

    render([]);
    await wait();

    expect(container.textContent).toContain("Payment sent");
    expect(container.textContent).toContain("100 USDC");

    unmount();
  });

  test("blocks review instead of switching to the gas asset when the selected token leaves the balances", async () => {
    const transfers: unknown[] = [];
    useSwapKitStore.setState({
      swapKit: {
        estimateTransactionFee: async () => AssetValue.from({ chain: Chain.Ethereum, value: "0.001" }),
        getWallet: () => undefined,
        transfer: (params: unknown) => {
          transfers.push(params);
          return Promise.resolve("0xhash");
        },
        validateAddress: () => true,
      } as never,
    });
    const { container, render, unmount } = mountSendFlow();
    const modalsBefore = useModalStore.getState().modals.length;

    render([eth, usdc]);
    await wait();
    typeInto(amountInput(container), "0.1");
    typeInto(container.querySelector<HTMLInputElement>('input[placeholder="Address"]') as HTMLInputElement, RECIPIENT);
    await wait(800);
    expect(findButton(container, "Review")?.disabled).toBe(false);

    render([eth]);
    await wait(800);

    expect(findButton(container, "Review")).toBeUndefined();
    const blocked = findButton(container, "Choose another asset");
    expect(blocked?.disabled).toBe(true);
    blocked?.click();
    await wait();
    expect(container.textContent).toContain("USDC is no longer available in this wallet.");
    expect(amountInput(container).value).toBe("0.1");
    expect(container.textContent).not.toContain("ETH");
    expect(useModalStore.getState().modals.length).toBe(modalsBefore);
    expect(transfers).toEqual([]);

    container.querySelector<HTMLElement>('[title="Choose asset"]')?.click();
    await wait();
    Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("ETH"))
      ?.click();
    await wait();
    expect(amountInput(container).value).toBe("");

    unmount();
  });

  test("Try again returns to the filled form without reopening the confirm dialog", async () => {
    useSwapKitStore.setState({
      swapKit: {
        estimateTransactionFee: async () => AssetValue.from({ chain: Chain.Ethereum, value: "0.001" }),
        getWallet: () => undefined,
        transfer: () => Promise.reject(new Error("insufficient funds")),
        validateAddress: () => true,
      } as never,
    });
    const { container, render, unmount } = mountSendFlow();

    render([eth, usdc]);
    await wait();
    typeInto(amountInput(container), "0.1");
    typeInto(container.querySelector<HTMLInputElement>('input[placeholder="Address"]') as HTMLInputElement, RECIPIENT);
    await wait(800);
    findButton(container, "Review")?.click();
    await wait();
    useModalStore.getState().modals.at(-1)?._promise.resolve({ confirmed: true, data: undefined });
    await wait();
    const modalsAfterFailure = useModalStore.getState().modals.length;

    findButton(container, "Try again")?.click();
    await wait();

    expect(useModalStore.getState().modals.length).toBe(modalsAfterFailure);
    expect(amountInput(container).value).toBe("0.1");
    expect(container.textContent).toContain(RECIPIENT.slice(0, 6));
    expect(findButton(container, "Review")?.disabled).toBe(false);

    unmount();
  });

  test("does not offer Try again when the payment may have been sent", async () => {
    useSwapKitStore.setState({
      swapKit: {
        estimateTransactionFee: async () => AssetValue.from({ chain: Chain.Ethereum, value: "0.001" }),
        getWallet: () => undefined,
        transfer: () => Promise.reject(new Error("rpc down")),
        validateAddress: () => true,
      } as never,
    });
    const { container, render, unmount } = mountSendFlow();

    render([eth, usdc]);
    await wait();
    typeInto(amountInput(container), "0.1");
    typeInto(container.querySelector<HTMLInputElement>('input[placeholder="Address"]') as HTMLInputElement, RECIPIENT);
    await wait(800);
    findButton(container, "Review")?.click();
    await wait();
    useModalStore.getState().modals.at(-1)?._promise.resolve({ confirmed: true, data: undefined });
    await wait();

    expect(container.textContent).toContain("It may have gone through.");
    expect(findButton(container, "Try again")).toBeUndefined();

    unmount();
  });

  test("Try again shows the blocked form when the selected token left the balances after a failure", async () => {
    useSwapKitStore.setState({
      swapKit: {
        estimateTransactionFee: async () => AssetValue.from({ chain: Chain.Ethereum, value: "0.001" }),
        getWallet: () => undefined,
        transfer: () => Promise.reject(new Error("insufficient funds")),
        validateAddress: () => true,
      } as never,
    });
    const { container, render, unmount } = mountSendFlow();

    render([eth, usdc]);
    await wait();
    typeInto(amountInput(container), "0.1");
    typeInto(container.querySelector<HTMLInputElement>('input[placeholder="Address"]') as HTMLInputElement, RECIPIENT);
    await wait(800);
    findButton(container, "Review")?.click();
    await wait();
    useModalStore.getState().modals.at(-1)?._promise.resolve({ confirmed: true, data: undefined });
    await wait();
    const modalsAfterFailure = useModalStore.getState().modals.length;

    render([eth]);
    await wait(800);
    findButton(container, "Try again")?.click();
    await wait();

    expect(useModalStore.getState().modals.length).toBe(modalsAfterFailure);
    expect(findButton(container, "Choose another asset")?.disabled).toBe(true);
    expect(container.textContent).toContain("USDC is no longer available in this wallet.");

    unmount();
  });

  test("transfers exactly what the confirm dialog showed when balances change while it is open", async () => {
    const transfers: GenericTransferParams[] = [];
    useSwapKitStore.setState({
      swapKit: {
        estimateTransactionFee: async () => AssetValue.from({ chain: Chain.Ethereum, value: "0.001" }),
        getWallet: () => undefined,
        transfer: (params: GenericTransferParams) => {
          transfers.push(params);
          return Promise.resolve("0xhash");
        },
        validateAddress: () => true,
      } as never,
    });
    const { container, render, unmount } = mountSendFlow();

    render([eth, usdc]);
    await wait();
    typeInto(amountInput(container), "40");
    typeInto(container.querySelector<HTMLInputElement>('input[placeholder="Address"]') as HTMLInputElement, RECIPIENT);
    await wait(800);
    findButton(container, "Review")?.click();
    await wait();

    const modal = useModalStore.getState().modals.at(-1);
    const { details } = (modal?.component as React.ReactElement<{ details: SendConfirmDetails }>).props;
    expect(details.asset).toBe(usdc.toString());

    render([eth.set("1.5"), usdc.set("10")]);
    await wait(800);
    render([eth.set("1.5")]);
    await wait(800);
    modal?._promise.resolve({ confirmed: true, data: undefined });
    await wait();

    expect(transfers).toHaveLength(1);
    const [sent] = transfers;
    expect(sent?.assetValue.toString()).toBe(details.asset);
    expect(sent?.assetValue.getValue("string")).toBe(details.amount);
    expect(sent?.recipient).toBe(details.recipient);
    expect(sent?.memo).toBe(details.memo);

    unmount();
  });
});
