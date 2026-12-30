import type { BrowserContext } from "@playwright/test";
import type { TrezorAnswer, TrezorEmulator } from "../trezor/emulator";
import type { WalletDriver } from "./types";

const SUITE_URL = "https://suite.trezor.io/";
const TIMEOUT_MS = 60_000;

// Goes through Trezor's own window, which asks for permission and closes once the device has answered
async function passSuiteWindow(context: BrowserContext) {
  const deadline = Date.now() + TIMEOUT_MS;
  const findWindow = () => context.pages().find((page) => page.url().startsWith(SUITE_URL));
  let opened = false;

  while (Date.now() < deadline) {
    const suite = findWindow();
    if (!suite && opened) return;
    if (suite) {
      opened = true;
      const button = suite.getByRole("button", { name: /^(Confirm|Close)$/ }).last();
      if (await button.isEnabled({ timeout: 500 }).catch(() => false)) {
        await button.click({ timeout: 2_000 }).catch(() => {});
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const text = await findWindow()?.locator("body").ariaSnapshot();
  throw new Error(`The Trezor window did not finish: ${text?.slice(0, 500) ?? "it never opened"}`);
}

export function createTrezorDriver(device: TrezorEmulator): WalletDriver {
  const answer = (value: TrezorAnswer) => async (context: BrowserContext) => {
    device.answerWith(value);
    await passSuiteWindow(context);
  };

  return {
    async approveConnection(context) {
      const widget = context.pages().at(-1);
      if (!widget) throw new Error("No widget page to connect the Trezor in");
      // The widget connects one chain at a time with Trezor and asks which one, then which address
      await widget.getByRole("button", { name: /^Connect (?!wallet)/ }).click();
      await answer("approve")(context);
      const dialog = widget.getByRole("dialog").filter({ hasText: "Pick the address to connect" });
      await dialog.getByRole("radio").first().click();
      await dialog.getByRole("button", { exact: true, name: "Connect" }).click();
    },
    approveSignature: answer("approve"),
    approveTransaction: () => Promise.reject(new Error("Trezor transactions are not automated yet")),
    async importSeed() {},
    rejectSignature: answer("reject"),
    async unlock() {},
    walletOption: "TREZOR",
    widgetLabel: "Trezor",
  };
}
