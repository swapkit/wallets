import { type BrowserContext, expect, type Frame, type Page } from "@playwright/test";
import { EXTENSION_PASSWORD } from "./wallets/types";

const POLL_MS = 1000;

function extensionPages(context: BrowserContext, extensionId: string) {
  return context
    .pages()
    .filter((page) => !page.isClosed() && page.url().startsWith(`chrome-extension://${extensionId}/`));
}

// OKX renders its screens inside an iframe, so every frame counts
async function readText(page: Page) {
  const texts = await Promise.all(
    page.frames().map((frame) =>
      frame
        .locator("body")
        // biome-ignore lint/nursery/useDomNodeTextContent: only visible text, Bitget keeps hidden screens in the DOM
        .innerText()
        .catch(() => ""),
    ),
  );
  return texts.filter(Boolean).join("\n");
}

// Pages under SES lockdown (MetaMask) refuse evaluate; Playwright's own click still checks the button is on top
async function clickVisibleButton(frame: Frame, labels: string[]) {
  for (const label of labels) {
    const button = frame
      .getByRole("button", { exact: true, name: label })
      .or(frame.getByText(label, { exact: true }))
      .filter({ visible: true })
      .last();
    if (!(await button.isEnabled({ timeout: 500 }).catch(() => false))) continue;
    if (
      await button.click({ timeout: 2000 }).then(
        () => true,
        // Many windows close as soon as they are pressed
        () => frame.page().isClosed(),
      )
    )
      return label;
  }
  return null;
}

export async function unlockIfLocked(page: Page) {
  const password = page.locator('input[type="password"]').filter({ visible: true }).first();
  if (!(await password.isVisible().catch(() => false))) return;
  await password.fill(EXTENSION_PASSWORD);
  await password.press("Enter");
  await expect(password).toBeHidden({ timeout: 60_000 });
}

async function clickWithMouse(page: Page, labels: string[]) {
  for (const frame of [...page.frames()].reverse()) {
    const clicked = await clickVisibleButton(frame, labels);
    if (clicked) return clicked;
  }
  return null;
}

// Extensions keep hidden dialogs in the DOM, so only the button that is really on top counts.
export async function clickTopmostButton(page: Page, labels: string[]) {
  for (const frame of [...page.frames()].reverse()) {
    const clicked = await clickTopmostButtonIn(frame, labels);
    if (clicked) return clicked;
  }
  return null;
}

function clickTopmostButtonIn(frame: Frame, labels: string[]) {
  return frame
    .evaluate((wanted) => {
      const onTop = [...document.querySelectorAll<HTMLElement>("button,[role=button]")].filter((button) => {
        if ((button as HTMLButtonElement).disabled) return false;
        const box = button.getBoundingClientRect();
        if (!box.width) return false;
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return !!hit && (hit === button || button.contains(hit));
      });

      for (const label of wanted) {
        // biome-ignore lint/nursery/useDomNodeTextContent: only visible text, Bitget keeps hidden screens in the DOM
        const button = onTop.filter((el) => el.innerText.trim().toLowerCase() === label.toLowerCase()).at(-1);
        if (button) {
          button.click();
          return label;
        }
      }
      return null;
    }, labels)
    .catch((error: Error) => (/SES_NO_EVAL|LavaMoat/.test(error.message) ? clickVisibleButton(frame, labels) : null));
}

export async function isPopupOpen(context: BrowserContext, extensionId: string, contains: RegExp) {
  for (const page of extensionPages(context, extensionId)) if (contains.test(await readText(page))) return true;
  return false;
}

export function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type PopupMatch = {
  contains?: RegExp;
  labels: string[];
  // Runs on every extension window first, e.g. to unlock a wallet that locked itself
  prepare?: (page: Page) => Promise<void>;
  // Presses with the mouse: some wallets ignore a click made by a script when it signs something
  mouse?: boolean;
  timeoutMs?: number;
};

// Waits for an extension window that shows `contains`, lets it settle, then presses the first matching label.
export async function approveInPopup(context: BrowserContext, extensionId: string, match: PopupMatch) {
  const deadline = Date.now() + (match.timeoutMs ?? 60_000);

  while (Date.now() < deadline) {
    for (const page of extensionPages(context, extensionId)) {
      await match.prepare?.(page);
      const before = await readText(page);
      if (!before || (match.contains && !match.contains.test(before))) continue;

      // Some wallets render a stale network first and swap it a moment later
      await page.waitForTimeout(1500);
      if ((await readText(page)) !== before) continue;

      const clicked = await (match.mouse ? clickWithMouse(page, match.labels) : clickTopmostButton(page, match.labels));
      if (clicked) return { clicked, text: before };
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }

  const seen = await Promise.all(
    extensionPages(context, extensionId).map(async (page) => `${page.url()}: ${(await readText(page)).slice(0, 200)}`),
  );
  throw new Error(
    `No extension window matched ${match.contains ?? "any"} with ${match.labels.join("/")}. Open: ${seen.join(" || ")}`,
  );
}
