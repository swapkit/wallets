import type { BrowserContext, Page } from "@playwright/test";

const POLL_MS = 1000;

function extensionPages(context: BrowserContext, extensionId: string) {
  return context
    .pages()
    .filter((page) => !page.isClosed() && page.url().startsWith(`chrome-extension://${extensionId}/`));
}

function readText(page: Page) {
  return (
    page
      .locator("body")
      // biome-ignore lint/nursery/useDomNodeTextContent: only visible text, Bitget keeps hidden screens in the DOM
      .innerText()
      .catch(() => "")
  );
}

// Extensions keep hidden dialogs in the DOM, so only the button that is really on top counts.
function clickTopmostButton(page: Page, labels: string[]) {
  return page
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
    .catch(() => null);
}

export function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type PopupMatch = {
  contains?: RegExp;
  labels: string[];
  // Runs on every extension window first, e.g. to unlock a wallet that locked itself
  prepare?: (page: Page) => Promise<void>;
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

      const clicked = await clickTopmostButton(page, match.labels);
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
