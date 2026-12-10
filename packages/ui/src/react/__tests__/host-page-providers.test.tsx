import { afterEach, describe, expect, test } from "bun:test";

import "./setup-dom";

import type { ComponentProps, ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import {
  ModalSpawner,
  SwapKitConfigProvider,
  SwapKitQueryClientProvider,
  SwapKitThemeProvider,
  SwapKitToaster,
  SwapKitTooltipProvider,
  showModal,
  useModalStore,
  useSwapKit,
  WalletConnectDialog,
} from "../index";

const THEME = { background: "220 18% 8%", surface: "220 14% 13%" };

const wait = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

let container: HTMLElement | undefined;
let root: Root | undefined;
let uncaughtErrors: unknown[] = [];

function render(element: ReactNode) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container, { onUncaughtError: (error) => uncaughtErrors.push(error) });
  root.render(element);
  return wait();
}

function clickButton(text: string) {
  const button = Array.from(document.body.querySelectorAll("button")).find((node) => node.textContent?.includes(text));
  expect(button).toBeDefined();
  button?.click();
  return wait();
}

// The provider tree the README documents for a page that renders no SwapKitWidget, without its SDK loader
function HostPageProviders({
  children,
  theme,
}: {
  children: ReactNode;
  theme?: ComponentProps<typeof SwapKitThemeProvider>["theme"];
}) {
  return (
    <SwapKitQueryClientProvider>
      <SwapKitConfigProvider wallets="all">
        <SwapKitThemeProvider theme={theme}>
          <SwapKitTooltipProvider delayDuration={500}>
            {children}
            <SwapKitToaster position="bottom-right" />
            <ModalSpawner />
          </SwapKitTooltipProvider>
        </SwapKitThemeProvider>
      </SwapKitConfigProvider>
    </SwapKitQueryClientProvider>
  );
}

function WalletStatus() {
  const { isWalletConnected } = useSwapKit();
  return <p>{isWalletConnected ? "Wallet connected" : "No wallet connected"}</p>;
}

function ConnectButton() {
  return (
    <button onClick={() => void showModal(<WalletConnectDialog />)} type="button">
      Connect a wallet
    </button>
  );
}

afterEach(() => {
  root?.unmount();
  container?.remove();
  toast.dismiss();
  useModalStore.setState({ modals: [] });
  document.body.innerHTML = "";
  uncaughtErrors = [];
});

describe("a host page that renders no SwapKitWidget", () => {
  test("uses useSwapKit and WalletConnectDialog inside the exported providers, themed, with toasts", async () => {
    await render(
      <HostPageProviders theme={THEME}>
        <WalletStatus />
        <ConnectButton />
      </HostPageProviders>,
    );

    expect(uncaughtErrors).toEqual([]);
    expect(document.body.textContent).toContain("No wallet connected");

    await clickButton("Connect a wallet");

    // A dialog that needs a widget-only provider throws here instead of rendering
    expect(uncaughtErrors).toEqual([]);
    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.textContent).toContain("Connect wallet");
    expect(dialog?.style.getPropertyValue("--sk-bg")).toBe(THEME.background);

    // Before loadSwapKit runs no wallet has chains, so picking one reports it through a toast
    await clickButton("MetaMask");

    const toaster = document.body.querySelector<HTMLElement>("[data-sonner-toaster]");
    expect(toaster?.textContent).toContain("This wallet does not support any chains");
    expect(toaster?.style.getPropertyValue("--sk-bg-surface")).toBe(THEME.surface);
    // The page adds no wrapper, so the toaster scopes the base styles itself
    expect(toaster?.classList.contains("swapkit-ui-preflight")).toBe(true);
    expect(uncaughtErrors).toEqual([]);
  });

  test("cannot call useSwapKit without SwapKitQueryClientProvider", async () => {
    await render(
      <SwapKitConfigProvider wallets="all">
        <WalletStatus />
      </SwapKitConfigProvider>,
    );

    expect(uncaughtErrors).toHaveLength(1);
    expect(String(uncaughtErrors[0])).toContain("useSwapKitQueryClient must be used inside <SwapKitWidget>");
  });
});
