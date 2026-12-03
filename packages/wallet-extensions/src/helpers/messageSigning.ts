import { Chain, SwapKitError, type WalletOption } from "@swapkit/helpers";

type SignerParams = { address: string; wallet: WalletOption };

export type TronMessageProvider = { signMessageV2?: (message: string) => Promise<string> };

function notSupportedError({ chain, wallet }: { chain: Chain; wallet: WalletOption }) {
  return new SwapKitError("core_wallet_sign_message_not_supported", {
    chain,
    message: "This wallet version cannot sign messages, please update it",
    wallet,
  });
}

function invalidSignatureError({ address, chain, wallet }: SignerParams & { chain: Chain }) {
  return new SwapKitError("core_wallet_sign_message_not_supported", {
    address,
    chain,
    message: "The wallet returned a signature that does not match the connected address",
    wallet,
  });
}

// TronLink answers v as 00 or 01 for Ledger accounts instead of 1b or 1c.
function toTronRecoverySignature(signature: unknown) {
  if (typeof signature !== "string" || !/^0x[0-9a-f]{130}$/i.test(signature)) return undefined;

  const v = Number.parseInt(signature.slice(130), 16);
  return v < 27 ? `${signature.slice(0, 130)}${(v + 27).toString(16)}` : signature;
}

export function hasTronMessageSigning(trx?: TronMessageProvider) {
  return typeof trx?.signMessageV2 === "function";
}

// TIP-191, as TronWeb signMessageV2: 0x-prefixed hex of r, s and v.
export function createTronMessageSigner({ address, trx, wallet }: SignerParams & { trx: TronMessageProvider }) {
  return async (message: string) => {
    if (!trx.signMessageV2) throw notSupportedError({ chain: Chain.Tron, wallet });

    const signature = toTronRecoverySignature(await trx.signMessageV2(message));
    const { verifyTronSignedMessage } = await import("@swapkit/toolboxes/tron");
    if (!(signature && verifyTronSignedMessage({ address, message, signature }))) {
      throw invalidSignatureError({ address, chain: Chain.Tron, wallet });
    }

    return signature;
  };
}
