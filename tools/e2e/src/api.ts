import { test } from "@playwright/test";
import { SKConfig, SwapKitApi } from "@swapkit/helpers";
import { API_URL, WIDGET_URL } from "./env";

const API_KEY = process.env.SWAPKIT_API_KEY ?? "";
const WIDGET_ID = process.env.SWAPKIT_WIDGET_ID ?? "";
const WIDGET_KEY = process.env.SWAPKIT_WIDGET_KEY ?? "";

export const HAS_API_CREDENTIALS = !!API_KEY || !!(WIDGET_ID && WIDGET_KEY);
export const NO_API_CREDENTIALS =
  "Set SWAPKIT_WIDGET_ID and SWAPKIT_WIDGET_KEY, or SWAPKIT_API_KEY, to use the SwapKit API";
// The playground settings that hold them
export const API_CREDENTIALS = API_KEY
  ? { apiKey: API_KEY, useApiKeyAuth: true }
  : { useApiKeyAuth: false, widgetId: WIDGET_ID, widgetKey: WIDGET_KEY };

// The SDK only signs requests with a widget key where there is a page, so it is told which one
Object.assign(globalThis, { window: { location: new URL(WIDGET_URL) } });
SKConfig.setEnv("isDev", true);
SKConfig.setEnv("devApiUrl", API_URL);
if (API_KEY) SKConfig.setApiKey("swapKit", API_KEY);
else {
  SKConfig.setWidgetId(WIDGET_ID);
  SKConfig.setWidgetKey(WIDGET_KEY);
}
SKConfig.set({ v3SwapFlow: { enabled: true } });

// A broken API looks like an empty wallet or an endless quote in the widget, so name it before starting
export async function requireApi() {
  test.info().skip(!HAS_API_CREDENTIALS, NO_API_CREDENTIALS);
  await SwapKitApi.getTokenListProviders().catch((error) => {
    throw new Error(`${API_URL} cannot serve balances or quotes`, { cause: error });
  });
}
