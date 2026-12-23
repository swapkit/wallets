import { test } from "@playwright/test";
import { signWidgetRequest } from "@swapkit/helpers";
import { API_URL, WIDGET_URL } from "./env";

export const WIDGET_ID = process.env.SWAPKIT_WIDGET_ID ?? "";
export const WIDGET_KEY = process.env.SWAPKIT_WIDGET_KEY ?? "";

// Signs a request made outside the browser the way the widget signs its own
export async function widgetAuthHeaders() {
  const { origin } = new URL(WIDGET_URL);
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await signWidgetRequest(WIDGET_KEY, WIDGET_ID, origin, timestamp);
  return { origin, "x-signature": signature, "x-timestamp": String(timestamp), "x-widget-id": WIDGET_ID };
}

// A broken API looks like an empty wallet or an endless quote in the widget, so name it before starting
export async function requireApi() {
  const missingCredentials = !WIDGET_ID || !WIDGET_KEY;
  test.info().skip(missingCredentials, "Set SWAPKIT_WIDGET_ID and SWAPKIT_WIDGET_KEY to use the SwapKit API");
  const response = await fetch(`${API_URL}/providers`, { headers: await widgetAuthHeaders() });
  if (!response.ok) throw new Error(`${API_URL} answered ${response.status}, so it cannot serve balances or quotes`);
}
