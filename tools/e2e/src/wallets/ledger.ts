import { type BrowserContext, expect, type Page } from "@playwright/test";
import { keepText } from "../links";
import { assertMaySpend } from "../spending";
import { showDeviceScreen } from "../ui/recording";
import { type DeviceReview, readReview } from "./ledger-review";
import { Speculos } from "./speculos";
import type { WalletDriver } from "./types";
import { installWebHid } from "./webhid";

// The device: it shows what it was asked to sign, and nothing is signed before `check` accepts it
export class LedgerDevice {
  check?: (review: DeviceReview) => unknown;
  version = "";
  private page?: Page;

  private constructor(private readonly emulator: Speculos) {}

  static async start(seedPhrase: string) {
    const device = new LedgerDevice(await Speculos.start(seedPhrase));
    try {
      device.version = await device.readVersion();
      return device;
    } catch (error) {
      await device.stop();
      throw error;
    }
  }

  stop() {
    return this.emulator.stop();
  }

  // The answer holds the name and the version of the open app, each one after its length
  private async readVersion() {
    const answer = Buffer.from(await this.emulator.exchange("b001000000"), "hex");
    const nameEnd = 2 + (answer[1] ?? 0);
    return answer.subarray(nameEnd + 1, nameEnd + 1 + (answer[nameEnd] ?? 0)).toString();
  }

  async plugInto(context: BrowserContext) {
    await installWebHid(context, (apdu) => this.emulator.exchange(apdu));
    context.on("page", (page) => (this.page ??= page));
  }

  async showOnVideo() {
    if (!process.env.E2E_VIDEO || !this.page) return;
    // What comes back to the wallet after a payment is close to its whole balance
    const hidden = /^Output #([2-9]|\d\d+) amount/.test(await this.emulator.screen());
    await showDeviceScreen(this.page, { hidden, image: await this.emulator.screenshot(), version: this.version });
  }

  private async readScreens() {
    const screens = [await this.emulator.waitForScreen(/^Review transaction/, 3 * 60_000)];
    await this.showOnVideo();
    for (let current = screens[0] ?? ""; !current.startsWith("Sign transaction"); screens.push(current)) {
      await this.emulator.press("right");
      const previous = current;
      await expect.poll(() => this.emulator.screen(), { intervals: [100] }).not.toBe(previous);
      current = await this.emulator.screen();
      await this.showOnVideo();
    }
    await keepText("ledger-screens", screens.join("\n"));
    return readReview(screens);
  }

  private async review() {
    if (!this.check) throw new Error("Say what the Ledger must show before answering it");
    const review = await this.readScreens();
    await this.check(review);
    return review;
  }

  async approve() {
    assertMaySpend();
    try {
      await this.review();
    } catch (error) {
      await this.pressReject().catch(() => {});
      throw error;
    }
    await this.emulator.press("both");
    await this.emulator.waitForScreen(/^Transaction signed/);
    await this.showOnVideo();
  }

  async reject() {
    await this.review();
    await this.pressReject();
  }

  private async pressReject() {
    await this.emulator.waitForScreen(/^Sign transaction/);
    await this.emulator.press("right");
    await this.emulator.waitForScreen(/^Reject transaction/);
    await this.showOnVideo();
    await this.emulator.press("both");
    await this.emulator.waitForScreen(/^(Transaction rejected|Zcash app is ready)/);
    await this.showOnVideo();
  }
}

export function createLedgerDriver(device: LedgerDevice): WalletDriver {
  return {
    // The Ledger is asked for its public key only, which needs no answer on the device
    async approveConnection(context) {
      const page = context.pages().at(-1);
      if (!page) throw new Error("No widget page to connect the Ledger in");
      await device.showOnVideo();
      // The chains have no visible name, only their icon
      await page
        .getByRole("dialog", { name: "Connect Ledger" })
        .getByRole("button")
        .filter({ has: page.getByRole("img", { exact: true, name: "ZEC" }) })
        .click();
      await page.getByRole("button", { exact: true, name: "Connect Zcash" }).click();
      const addresses = page.getByRole("dialog", { name: "Select Zcash address" });
      await addresses.getByRole("radio").filter({ hasText: "m/44'/133'/0'/0/0" }).click({ timeout: 60_000 });
      await addresses.getByRole("button", { exact: true, name: "Connect" }).click();
    },
    approveSignature: () => Promise.reject(new Error("Ledger signs no Zcash messages")),
    approveTransaction: () => device.approve(),
    async importSeed() {},
    async unlock() {},
    walletOption: "LEDGER",
    widgetLabel: "Ledger",
  };
}
