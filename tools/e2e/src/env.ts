// The dev server drops Cardano, NEAR and TON from the keystore wallet, so the wallet-mode tests run a bundled widget
export const BUNDLED_WIDGET = !!process.env.E2E_BUNDLED;
export const WIDGET_URL = process.env.E2E_WIDGET_URL ?? `http://localhost:${BUNDLED_WIDGET ? 5180 : 5173}`;
export const USE_DEV_API = process.env.SWAPKIT_API_ENV === "dev";
export const API_URL = USE_DEV_API ? "https://dev-api.swapkit.dev" : "https://api.swapkit.dev";

// A broken API looks like an empty wallet or an endless quote in the widget, so name it before starting
export async function requireApi() {
  const response = await fetch(`${API_URL}/providers`, { headers: { "x-api-key": process.env.SWAPKIT_API_KEY ?? "" } });
  if (!response.ok) throw new Error(`${API_URL} answered ${response.status}, so it cannot serve balances or quotes`);
}
