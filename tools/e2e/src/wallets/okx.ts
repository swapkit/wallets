import { expect, type Frame, type Locator, type Page } from "@playwright/test";
import { approveInPopup } from "../popup";
import { pasteSecret } from "../seed";
import { EXTENSION_PASSWORD, type WalletDriver } from "./types";

// OKX draws each screen in a ses.html iframe or in the page itself, and the iframe can be there but empty
function ui(page: Page): Frame {
  return page.frames().find((frame) => frame.url().includes("/ses.html")) ?? page.mainFrame();
}

const uiFrames = (page: Page) => [...new Set([ui(page), page.mainFrame()])];

async function findVisible(page: Page, find: (frame: Frame) => Locator) {
  for (const frame of uiFrames(page)) {
    const target = find(frame).filter({ visible: true }).first();
    if (await target.isVisible().catch(() => false)) return target;
  }
  return null;
}

async function unlockIfLocked(page: Page) {
  const password = await findVisible(page, (frame) => frame.getByPlaceholder(/password/i));
  if (!password) return;
  // OKX ignores a password entered while it is still starting, and sometimes unlocks before Enter is pressed
  await expect(async () => {
    if (await password.isEnabled({ timeout: 1000 }).catch(() => false)) {
      await password.fill(EXTENSION_PASSWORD, { timeout: 3000 }).catch(() => {});
      await password.press("Enter", { timeout: 3000 }).catch(() => {});
    }
    await expect(password).toBeHidden({ timeout: 5000 });
  }).toPass({ timeout: 45_000 });
}

const connectionPopup = { labels: ["Connect", "Approve", "Confirm"], prepare: unlockIfLocked };
const transactionPopup = { labels: ["Confirm", "Approve", "Sign", "Register"], mouse: true, prepare: unlockIfLocked };

export const okx: WalletDriver = {
  async approveConnection(context, extensionId) {
    await approveInPopup(context, extensionId, connectionPopup);
  },

  async approveSignature(context, extensionId) {
    await approveInPopup(context, extensionId, { labels: ["Confirm", "Sign", "Approve"], prepare: unlockIfLocked });
  },

  async approveTransaction(context, extensionId) {
    await approveInPopup(context, extensionId, transactionPopup);
  },

  connectionPopup,

  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/home.html`);
    // Onboarding screens move between the page and the iframe, so look in both
    const click = async (name: string, timeout = 30_000) => {
      await expect
        .poll(
          async () => {
            for (const frame of uiFrames(page)) {
              const target = frame
                .getByRole("button", { exact: true, name })
                .or(frame.getByText(name, { exact: true }))
                .filter({ visible: true })
                .first();
              if (
                await target.click({ timeout: 5000 }).then(
                  () => true,
                  () => false,
                )
              )
                return true;
            }
            return false;
          },
          { timeout },
        )
        .toBe(true);
    };

    await click("Import wallet");
    await click("Seed phrase or private key");
    // A phishing reminder shows up on some runs only
    await click("OK", 5000).catch(() => {});
    await pasteSecret(ui(page).getByRole("textbox").first(), seed);
    await click("Confirm");
    await click("Next");
    for (const placeholder of ["Enter at least 8 characters", "Re-enter new password"])
      await ui(page).getByPlaceholder(placeholder).fill(EXTENSION_PASSWORD);
    await click("Confirm");
    // Some runs end on a welcome tab with this button, others go straight to the wallet
    await expect
      .poll(
        async () => {
          for (const tab of context.pages()) {
            const open = tab.getByRole("button", { name: "Open wallet" });
            if (
              await open.click({ timeout: 1000 }).then(
                () => true,
                () => false,
              )
            )
              return true;
            if (await findVisible(tab, (frame) => frame.getByText("Receive", { exact: true }))) return true;
          }
          return false;
        },
        { timeout: 90_000 },
      )
      .toBe(true);
    // OKX persists the new wallet a little after onboarding ends; closing earlier loses it on restart
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    await page.close().catch(() => {});
  },
  transactionPopup,

  async unlock(context, extensionId) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.waitForTimeout(3000);
    await unlockIfLocked(page);
    await page.close();
  },
  walletOption: "OKX",
  widgetLabel: "OKX",
};
