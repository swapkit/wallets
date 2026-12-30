import type { BrowserContext, Page } from "@playwright/test";

type DeviceScreen = { hidden: boolean; image: string; version: string };

// Recordings are public: hides the settings, which hold the API key, and covers what the wallet holds but not what a
// payment moves
export async function hidePrivateData(context: BrowserContext) {
  await context.addInitScript(() => {
    // A blurred number can still be read
    const COVERED = { background: "#444", color: "transparent" };
    const AMOUNT = /^(Available |Bal: )?[$≈<]? ?[\d,]*\.?\d+( [A-Z]+)?$/;
    const HOLDINGS = /^(Select Zcash address|Wallets|Zcash|Send)$/;
    const holds = (element: Element) => {
      const text = element.textContent?.trim() ?? "";
      if (!AMOUNT.test(text)) return false;
      const title = element.closest("[role=dialog]")?.querySelector("h1,h2,h3")?.textContent?.trim();
      return title === undefined ? /^Bal: /.test(text) : HOLDINGS.test(title);
    };
    const style = document.createElement("style");
    style.textContent = '[aria-label="Widget Studio settings"] { visibility: hidden; }';
    const cover = () => {
      if (!style.isConnected) document.head?.append(style);
      for (const element of document.querySelectorAll<HTMLElement>("main *, [role=dialog] *"))
        Object.assign(element.style, holds(element) ? COVERED : { background: "", color: "" });
    };
    new MutationObserver(cover).observe(document, { characterData: true, childList: true, subtree: true });
  });
}

// Next to the widget, so one video shows both at the same time
export async function showDeviceScreen(page: Page, { hidden, image, version }: DeviceScreen) {
  await page.evaluate(
    ({ cover, source, title }) => {
      const id = "e2e-ledger-screen";
      const existing = document.getElementById(id);
      const panel = existing ?? document.createElement("div");
      if (!existing) {
        panel.id = id;
        panel.style.cssText =
          "position:fixed;left:24px;top:360px;z-index:2147483647;pointer-events:none;padding:12px;border-radius:12px;background:#111;color:#fff;font:600 13px system-ui";
        const caption = document.createElement("div");
        const screen = document.createElement("img");
        screen.style.cssText = "display:block;width:320px;margin-top:8px;image-rendering:pixelated";
        panel.append(caption, screen);
        document.documentElement.append(panel);
      }
      const screen = panel.querySelector("img");
      if (!screen) return;
      screen.src = source;
      screen.style.filter = cover ? "brightness(0)" : "";
      if (panel.firstElementChild) panel.firstElementChild.textContent = title;
    },
    {
      cover: hidden,
      source: `data:image/png;base64,${image}`,
      title: hidden ? "Change amount, hidden in this video" : `Ledger emulator, Zcash app ${version}`,
    },
  );
  // Long enough to read each screen
  await page.waitForTimeout(700);
}
