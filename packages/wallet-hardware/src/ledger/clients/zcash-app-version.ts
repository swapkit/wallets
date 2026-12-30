import { SwapKitError } from "@swapkit/helpers";
import { firstValueFrom } from "rxjs";

import type { LedgerDMKSession } from "../helpers/dmk";
import { zcashSigningError } from "./zcash-transaction";

// First Zcash app that signs for NU8
const MIN_ZCASH_APP_VERSION = "3.12.0";
const UNRELATED_ERROR_KEYS = new Set<string>([
  "wallet_connection_rejected_by_user",
  "wallet_ledger_connection_error",
  "wallet_ledger_device_locked",
]);

async function getOpenZcashAppVersion({ dmk, sessionId }: LedgerDMKSession) {
  try {
    const state = await firstValueFrom(dmk.getDeviceSessionState({ sessionId }));
    return "currentApp" in state && state.currentApp.name === "Zcash" ? state.currentApp.version : undefined;
  } catch (error) {
    void error;
    return undefined;
  }
}

/** An app older than NU8 fails with a generic status word, so the error is explained from the open app's version. */
export async function explainOutdatedZcashApp({ error, session }: { error: unknown; session: LedgerDMKSession }) {
  if (error instanceof SwapKitError && UNRELATED_ERROR_KEYS.has(error.errorKey)) return error;

  const appVersion = await getOpenZcashAppVersion(session);
  const isOutdated = !!appVersion && appVersion.localeCompare(MIN_ZCASH_APP_VERSION, "en", { numeric: true }) < 0;
  if (!isOutdated) return error;

  return zcashSigningError(
    `The Zcash app on your Ledger (${appVersion}) is out of date. Update it to ${MIN_ZCASH_APP_VERSION} or later in Ledger's app and try again. If the update isn't offered, update your Ledger's firmware first.`,
    { appVersion },
    error,
  );
}
