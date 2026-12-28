import type { Locator } from "@playwright/test";
import { decryptFromKeystore, encryptToKeyStore, generatePhrase } from "@swapkit/wallet-keystore";

// E2E_SEED_PHRASE for local runs, or the encrypted keystore of the same wallet.
export async function loadSeedPhrase() {
  if (process.env.E2E_SEED_PHRASE) return process.env.E2E_SEED_PHRASE.trim();

  const { E2E_KEYSTORE_JSON, E2E_KEYSTORE_PASSWORD } = process.env;
  if (!(E2E_KEYSTORE_JSON && E2E_KEYSTORE_PASSWORD)) {
    throw new Error("Set E2E_SEED_PHRASE, or E2E_KEYSTORE_JSON and E2E_KEYSTORE_PASSWORD");
  }

  return (await decryptFromKeystore(JSON.parse(E2E_KEYSTORE_JSON), E2E_KEYSTORE_PASSWORD)).trim();
}

// Traces and reports record every value typed or filled, so the seed reaches the wallet through the clipboard:
// a throwaway page writes it there via a binding and the wallet page gets a paste key press
export async function pasteSecret(target: Locator, secret: string) {
  const page = target.page();
  const origin = "https://e2e-clipboard.invalid";
  const helper = await page.context().newPage();
  await helper.route(`${origin}/`, (route) => route.fulfill({ body: "<html></html>", contentType: "text/html" }));
  await helper.goto(`${origin}/`);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await helper.exposeFunction("__e2eSecret", () => secret);
  const write = (clear: boolean) =>
    helper.evaluate(async (empty) => {
      const value = empty ? "" : await (window as unknown as { __e2eSecret: () => Promise<string> }).__e2eSecret();
      await navigator.clipboard.writeText(value);
    }, clear);

  await helper.bringToFront();
  await write(false);
  await page.bringToFront();
  await target.click();
  await page.keyboard.press("ControlOrMeta+V");
  await helper.bringToFront();
  await write(true);
  await helper.close();
  await page.bringToFront();
}

export const NO_WALLET = "Set the test wallet: E2E_SEED_PHRASE, or E2E_KEYSTORE_JSON and E2E_KEYSTORE_PASSWORD";

export function hasTestWallet() {
  const { E2E_KEYSTORE_JSON, E2E_KEYSTORE_PASSWORD, E2E_SEED_PHRASE } = process.env;
  return !!E2E_SEED_PHRASE || !!(E2E_KEYSTORE_JSON && E2E_KEYSTORE_PASSWORD);
}

// The keystore wallet unlocks from a keystore file; a seed phrase is wrapped into one with a throwaway password.
export async function loadKeystore() {
  const { E2E_KEYSTORE_JSON, E2E_KEYSTORE_PASSWORD } = process.env;
  // Dots on a recording tell how long a password is, so recordings use a throwaway one
  if (E2E_KEYSTORE_JSON && E2E_KEYSTORE_PASSWORD && !process.env.E2E_VIDEO)
    return { json: E2E_KEYSTORE_JSON, password: E2E_KEYSTORE_PASSWORD };

  return wrapInKeystore(await loadSeedPhrase());
}

// A wallet nobody has used before, so every chain answers as it does for a new user
export const generateSeedPhrase = () => generatePhrase(12);

export async function wrapInKeystore(phrase: string) {
  const password = crypto.randomUUID();
  return { json: JSON.stringify(await encryptToKeyStore(phrase, password)), password };
}
