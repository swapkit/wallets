import { hex } from "@scure/base";
import { type CardanoMessageSignature, Chain, SwapKitError, type WalletOption } from "@swapkit/helpers";
import type { CardanoWallet } from "@swapkit/toolboxes/cardano";
import { invalidSignatureError } from "./messageSigning";

export type Cip30Api = {
  getChangeAddress: () => Promise<string>;
  getNetworkId: () => Promise<number>;
  getUnusedAddresses: () => Promise<string[]>;
  getUsedAddresses: () => Promise<string[]>;
  signData?: (address: string, payload: string) => Promise<Partial<CardanoMessageSignature> | undefined>;
  signTx: (transaction: string, partialSign?: boolean) => Promise<string>;
};

export type Cip30Provider = {
  apiVersion: string;
  enable: () => Promise<Cip30Api>;
  icon: string;
  isEnabled: () => Promise<boolean>;
  name: string;
};

export const CARDANO_MAINNET_NETWORK_ID = 1;
export const CIP30_REFUSED = -3;
const CIP30_SIGN_DECLINED = 2;
// The standard code, and the one OKX answers instead
const CIP30_SIGN_DATA_DECLINED: readonly unknown[] = [3, 4001];

export function getCip30ErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
}

export function toCip30SwapKitError(
  error: unknown,
  errorKey:
    | "core_wallet_connection_failed"
    | "core_wallet_sign_message_not_supported"
    | "toolbox_cardano_sign_transaction_failed",
  info: Record<string, unknown> = {},
) {
  if (error instanceof SwapKitError) return error;

  const message = error instanceof Error ? error.message : (error as { info?: unknown } | undefined)?.info;
  return new SwapKitError(errorKey, { ...info, code: getCip30ErrorCode(error), message });
}

export async function getCip30PaymentAddress(
  api: Pick<Cip30Api, "getChangeAddress" | "getUnusedAddresses" | "getUsedAddresses">,
) {
  const [usedAddress] = await api.getUsedAddresses();
  if (usedAddress) return usedAddress;

  const [unusedAddress] = await api.getUnusedAddresses();
  return unusedAddress ?? api.getChangeAddress();
}

function createCip30MessageSigner({
  address,
  api,
  wallet,
  walletAddress,
}: {
  address: string;
  api: Pick<Cip30Api, "signData">;
  wallet: WalletOption;
  walletAddress: string;
}) {
  if (typeof api.signData !== "function") return undefined;

  return async (message: string): Promise<CardanoMessageSignature> => {
    const payload = hex.encode(new TextEncoder().encode(message));
    const signed = await api.signData?.(walletAddress, payload).catch((error: unknown) => {
      throw CIP30_SIGN_DATA_DECLINED.includes(getCip30ErrorCode(error))
        ? new SwapKitError("core_transaction_user_rejected", { chain: Chain.Cardano })
        : toCip30SwapKitError(error, "core_wallet_sign_message_not_supported", { chain: Chain.Cardano, wallet });
    });
    const { key, signature } = signed ?? {};
    const { verifyCardanoSignedMessage } = await import("@swapkit/toolboxes/cardano");
    if (!(key && signature && (await verifyCardanoSignedMessage({ address, message, publicKey: key, signature })))) {
      throw invalidSignatureError({ address, chain: Chain.Cardano, wallet });
    }

    return { key, signature };
  };
}

export async function getCip30Toolbox(
  api: Pick<Cip30Api, "signData" | "signTx">,
  walletAddress: string,
  wallet: WalletOption,
): Promise<CardanoWallet & { address: string; signing: { message: boolean } }> {
  const { addCardanoVkeyWitnesses, decodeCardanoWitnessSet, getCardanoAddressFromBytes, getCardanoToolbox } =
    await import("@swapkit/toolboxes/cardano");

  const address = walletAddress.startsWith("addr")
    ? walletAddress
    : await getCardanoAddressFromBytes(hex.decode(walletAddress));

  const signMessage = createCip30MessageSigner({ address, api, wallet, walletAddress });
  const signer = {
    address,
    connect: () => Promise.resolve({ address }),
    disconnect: () => Promise.resolve(),
    getAddress: () => Promise.resolve(address),
    signMessage,
    signTransaction: async (transaction: string) => {
      const witnessSet = await api.signTx(transaction).catch((error: unknown) => {
        throw getCip30ErrorCode(error) === CIP30_SIGN_DECLINED
          ? new SwapKitError("core_transaction_user_rejected", { chain: Chain.Cardano })
          : toCip30SwapKitError(error, "toolbox_cardano_sign_transaction_failed");
      });

      return addCardanoVkeyWitnesses(transaction, await decodeCardanoWitnessSet(witnessSet));
    },
  };

  return { ...getCardanoToolbox({ signer }), address, signing: { message: !!signMessage } };
}
