import {
  Chain,
  type DerivationPathArray,
  derivationPathToString,
  SwapKitError,
  type UTXOChain,
} from "@swapkit/helpers";
import { isSingleKeyBIP137Address, stripPrefix, verifyBitcoinSignedMessage } from "@swapkit/toolboxes/utxo";
import type { CoinSymbol } from "@trezor/connect-web";

const REJECTION_CODES = new Set([
  "Failure_ActionCancelled",
  "Failure_PinCancelled",
  "Method_Cancel",
  "Method_Interrupted",
  "Method_PermissionsNotGranted",
]);

export function createTrezorMessageSigner({
  address,
  chain,
  derivationPath,
}: {
  address: string;
  chain: UTXOChain;
  derivationPath: DerivationPathArray;
}) {
  if (!isSingleKeyBIP137Address(address, chain)) return undefined;

  return async (message: string) => {
    const TrezorConnect = (await import("@trezor/connect-web")).default;
    const result = await TrezorConnect.signMessage({
      coin: chain.toLowerCase() as CoinSymbol,
      message,
      path: derivationPathToString(derivationPath),
    });

    if (!result.success) {
      const { code, message: error } = result.error;
      throw new SwapKitError({
        errorKey: REJECTION_CODES.has(code) ? "core_transaction_user_rejected" : "toolbox_utxo_message_signing_failed",
        info: { chain, code, error },
      });
    }

    const { payload } = result;
    const signer = chain === Chain.BitcoinCash ? stripPrefix(payload.address) : payload.address;
    const { signature } = payload;

    if (signer !== address || !verifyBitcoinSignedMessage({ address, chain, message, signature })) {
      throw new SwapKitError({
        errorKey: "toolbox_utxo_message_signing_failed",
        info: { address, chain, error: "Signature does not match the connected address", signer },
      });
    }

    return signature;
  };
}
