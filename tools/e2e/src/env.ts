export const WIDGET_URL = process.env.E2E_WIDGET_URL ?? "http://localhost:5173";
export const USE_DEV_API = process.env.SWAPKIT_API_ENV === "dev";

// A broken API looks like an empty wallet or an endless quote in the widget, so name it before starting
export async function requireApi() {
  const host = USE_DEV_API ? "dev-api.swapkit.dev" : "api.swapkit.dev";
  const response = await fetch(`https://${host}/providers`, {
    headers: { "x-api-key": process.env.SWAPKIT_API_KEY ?? "" },
  });
  if (!response.ok) throw new Error(`${host} answered ${response.status}, so it cannot serve balances or quotes`);
}
