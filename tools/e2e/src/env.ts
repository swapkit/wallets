export const WIDGET_URL = process.env.E2E_WIDGET_URL ?? "http://localhost:5173";
export const USE_DEV_API = process.env.SWAPKIT_API_ENV === "dev";
export const API_URL = USE_DEV_API ? "https://dev-api.swapkit.dev" : "https://api.swapkit.dev";
