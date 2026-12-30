import { type BrowserContext, expect, type Page } from "@playwright/test";
import type { WalletDriver } from "../wallets/types";
import type { HardwareDevice } from "./types";

const widgetPage = (context: BrowserContext) => {
  const [page] = context.pages();
  if (!page) throw new Error("The widget is not open");
  return page;
};

// Screens split long texts in lines
export const withoutSpaces = (text: string) => text.replaceAll(/\s/g, "");

// They connect one chain at a time, and on Bitcoin the user picks the address
async function chooseChain(page: Page) {
  await page.getByRole("button", { name: /^Connect (?!wallet)\w/ }).click();
}

async function chooseFirstAddress(page: Page) {
  const picker = page.getByRole("dialog").filter({ hasText: "Select Bitcoin address" });
  await picker.getByText("m/84'/0'/0'/0/0", { exact: true }).click({ timeout: 60_000 });
  await picker.getByRole("button", { exact: true, name: "Connect" }).click();
}

const isBitcoin = (page: Page) => page.getByText("Select Bitcoin address").isVisible();

const UNUSED = { async importSeed() {}, async unlock() {} };

export function ledgerDriver(device: HardwareDevice, pages: string[]): WalletDriver {
  const answer = async (decision: "approve" | "reject") => {
    pages.push(...(await device.answer(decision)));
  };
  return {
    ...UNUSED,
    async approveConnection(context) {
      const page = widgetPage(context);
      await chooseChain(page);
      const connected = page.locator("main").getByRole("button", { name: /^LEDGER\b/ });
      await expect(connected.or(page.getByText("Select Bitcoin address"))).toBeVisible({ timeout: 60_000 });
      if (await isBitcoin(page)) await chooseFirstAddress(page);
    },
    approveSignature: () => answer("approve"),
    approveTransaction: () => answer("approve"),
    rejectSignature: () => answer("reject"),
    rejectTransaction: () => answer("reject"),
    walletOption: "LEDGER",
    widgetLabel: "Ledger",
  };
}

// Trezor asks in a page of its own, Trezor Suite, and then on the device
async function answerInSuite(context: BrowserContext, device: HardwareDevice, decision: "approve" | "reject") {
  const suite = context.pages()[1] ?? (await context.waitForEvent("page", { timeout: 60_000 }));
  const pages: string[] = [];
  const consent = suite.getByText("Allow anonymous data collection");
  const proceed = suite.getByRole("button", { exact: true, name: "Confirm" });
  const close = suite.getByRole("button", { exact: true, name: "Close" });
  const deadline = Date.now() + 90_000;
  while (!suite.isClosed()) {
    if (Date.now() > deadline) throw new Error(`Trezor Suite never finished. The device showed: ${pages.join(" | ")}`);
    const quick = { timeout: 2_000 };
    if (await consent.isVisible())
      await suite
        .locator('input[type="checkbox"]')
        .first()
        .uncheck({ force: true, ...quick })
        .catch(() => {});
    if (await device.isWaiting()) pages.push(...(await device.answer(decision)));
    else if (await proceed.isVisible().catch(() => false)) await proceed.click(quick).catch(() => {});
    else if (await close.isVisible().catch(() => false)) await close.click(quick).catch(() => {});
    else await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return pages;
}

export function trezorDriver(device: HardwareDevice, pages: string[]): WalletDriver {
  const answer = async (context: BrowserContext, decision: "approve" | "reject") => {
    pages.push(...(await answerInSuite(context, device, decision)));
  };
  return {
    ...UNUSED,
    async approveConnection(context) {
      const page = widgetPage(context);
      await chooseChain(page);
      await answer(context, "approve");
      const connected = page.locator("main").getByRole("button", { name: /^TREZOR\b/ });
      await expect(connected.or(page.getByText("Select Bitcoin address"))).toBeVisible({ timeout: 60_000 });
      if (await isBitcoin(page)) await chooseFirstAddress(page);
    },
    approveSignature: (context) => answer(context, "approve"),
    approveTransaction: (context) => answer(context, "approve"),
    rejectSignature: (context) => answer(context, "reject"),
    rejectTransaction: (context) => answer(context, "reject"),
    walletOption: "TREZOR",
    widgetLabel: "Trezor",
  };
}
