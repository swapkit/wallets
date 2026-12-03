import { base58 } from "@scure/base";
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

// Phantom answers { signature }, Bitget [{ signature }], others the bytes alone.
function toSolanaSignatureBytes(response: unknown): Uint8Array | undefined {
  const entry = Array.isArray(response) ? response[0] : response;
  const bytes = entry && typeof entry === "object" && "signature" in entry ? entry.signature : entry;
  return bytes instanceof Uint8Array || Array.isArray(bytes) ? new Uint8Array(bytes) : undefined;
}

// ed25519 over the UTF-8 bytes of the message, returned as base58.
export function createSolanaMessageSigner({
  address,
  sign,
  wallet,
}: SignerParams & { sign?: (message: Uint8Array) => unknown }) {
  return async (message: string) => {
    if (!sign) throw notSupportedError({ chain: Chain.Solana, wallet });

    const bytes = toSolanaSignatureBytes(await sign(new TextEncoder().encode(message)));
    const signature = bytes && base58.encode(bytes);
    const { verifySolanaSignedMessage } = await import("@swapkit/toolboxes/solana");
    if (!(signature && verifySolanaSignedMessage({ address, message, signature }))) {
      throw invalidSignatureError({ address, chain: Chain.Solana, wallet });
    }

    return signature;
  };
}

// BIP-137 as base64 of 65 bytes, which proves only legacy and native SegWit single-key addresses.
export async function createBitcoinMessageSigner({
  address,
  sign,
  wallet,
}: SignerParams & { sign?: (message: string) => unknown }) {
  const { isSingleKeyBIP137Address, verifyBitcoinSignedMessage } = await import("@swapkit/toolboxes/utxo");
  if (!(sign && isSingleKeyBIP137Address(address, Chain.Bitcoin))) return undefined;

  return async (message: string) => {
    const signature = await sign(message);
    if (
      !(
        typeof signature === "string" &&
        verifyBitcoinSignedMessage({ address, chain: Chain.Bitcoin, message, signature })
      )
    ) {
      throw invalidSignatureError({ address, chain: Chain.Bitcoin, wallet });
    }

    return signature;
  };
}
