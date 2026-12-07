import { Chain, SwapKitError, type WalletOption } from "@swapkit/helpers";

type SignerParams = { address: string; wallet: WalletOption };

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

// TIP-191, as TronWeb signMessageV2: 0x-prefixed hex of r, s and v.
export function createTronMessageSigner({
  address,
  signMessageV2,
  wallet,
}: SignerParams & { signMessageV2?: (message: string) => Promise<string> }) {
  if (!signMessageV2) return undefined;

  return async (message: string) => {
    const signature = toTronRecoverySignature(await signMessageV2(message));
    const { verifyTronSignedMessage } = await import("@swapkit/toolboxes/tron");
    if (!(signature && verifyTronSignedMessage({ address, message, signature }))) {
      throw invalidSignatureError({ address, chain: Chain.Tron, wallet });
    }

    return signature;
  };
}
