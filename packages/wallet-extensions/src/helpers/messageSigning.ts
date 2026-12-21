import { base58 } from "@scure/base";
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

// ed25519 over the UTF-8 bytes of the message, returned as base58.
export function createSolanaMessageSigner({
  address,
  sign,
  wallet,
}: SignerParams & { sign?: (message: Uint8Array) => Promise<Uint8Array | undefined> }) {
  if (!sign) return undefined;

  return async (message: string) => {
    const bytes = await sign(new TextEncoder().encode(message));
    const signature = bytes && base58.encode(new Uint8Array(bytes));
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

// Sui personal message: the serialized base64 signature (scheme flag, signature, public key), as the keystore.
export function createSuiMessageSigner({
  address,
  sign,
  wallet,
}: SignerParams & { sign?: (message: Uint8Array) => Promise<unknown> }) {
  if (!sign) return undefined;

  return async (message: string) => {
    const signed = await sign(new TextEncoder().encode(message));
    const signature = typeof signed === "string" ? signed : (signed as { signature?: unknown } | undefined)?.signature;
    const { verifySuiSignedMessage } = await import("@swapkit/toolboxes/sui");
    if (!(typeof signature === "string" && (await verifySuiSignedMessage({ address, message, signature })))) {
      throw invalidSignatureError({ address, chain: Chain.Sui, wallet });
    }

    return signature;
  };
}
