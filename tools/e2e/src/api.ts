import { test } from "@playwright/test";
import { SKConfig, SwapKitApi } from "@swapkit/helpers";
import { API_URL, WIDGET_URL } from "./env";

export const WIDGET_ID = process.env.SWAPKIT_WIDGET_ID ?? "";
export const WIDGET_KEY = process.env.SWAPKIT_WIDGET_KEY ?? "";

// The SDK only signs requests with a widget key where there is a page, so it is told which one
Object.assign(globalThis, { window: { location: new URL(WIDGET_URL) } });
SKConfig.setEnv("isDev", true);
SKConfig.setEnv("devApiUrl", API_URL);
SKConfig.setWidgetId(WIDGET_ID);
SKConfig.setWidgetKey(WIDGET_KEY);
SKConfig.set({ v3SwapFlow: { enabled: true } });

// A broken API looks like an empty wallet or an endless quote in the widget, so name it before starting
export async function requireApi() {
  const missingCredentials = !WIDGET_ID || !WIDGET_KEY;
  test.info().skip(missingCredentials, "Set SWAPKIT_WIDGET_ID and SWAPKIT_WIDGET_KEY to use the SwapKit API");
  await SwapKitApi.getTokenListProviders().catch((error) => {
    throw new Error(`${API_URL} cannot serve balances or quotes`, { cause: error });
  });
}
