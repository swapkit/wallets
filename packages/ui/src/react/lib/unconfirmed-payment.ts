import { getErrorKey } from "./api-errors";

export const UNCONFIRMED_PAYMENT_TITLE = "We couldn’t confirm the payment";
export const UNCONFIRMED_PAYMENT_TEXT =
  "It may have gone through. Check your wallet activity or the explorer before you try again.";

export function isUnconfirmedPaymentError(error: unknown) {
  return getErrorKey(error) === "toolbox_tron_broadcast_unconfirmed";
}
