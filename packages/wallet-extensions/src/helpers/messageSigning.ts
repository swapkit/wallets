import { base58 } from "@scure/base";
import { type CardanoMessageSignature, Chain, SwapKitError, type WalletOption } from "@swapkit/helpers";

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

type TonSignDataReply = {
  address?: unknown;
  domain?: unknown;
  payload?: unknown;
  signature?: unknown;
  timestamp?: unknown;
};

// TON Connect signData of a text payload; the domain and timestamp signed are the ones the wallet chose.
export function createTonMessageSigner({
  address,
  signData,
  wallet,
  walletStateInit,
}: SignerParams & { signData?: (text: string) => Promise<TonSignDataReply>; walletStateInit?: string }) {
  if (!signData) return undefined;

  return async (message: string) => {
    const { address: signer, domain, payload, signature, timestamp } = await signData(message);
    const { Address } = await import("@ton/core");
    const { verifyTonSignedData } = await import("@swapkit/toolboxes/ton");
    const signedText = payload as { text?: unknown; type?: unknown } | undefined;
    const signerAddress =
      typeof signer === "string" && (Address.isRaw(signer) || Address.isFriendly(signer))
        ? Address.parse(signer)
        : undefined;

    if (
      !(
        signerAddress?.equals(Address.parse(address)) &&
        signedText?.type === "text" &&
        signedText.text === message &&
        typeof domain === "string" &&
        typeof signature === "string" &&
        typeof timestamp === "number"
      )
    ) {
      throw invalidSignatureError({ address, chain: Chain.Ton, wallet });
    }

    const isValid = await verifyTonSignedData({ address, domain, message, signature, timestamp, walletStateInit });
    if (isValid === undefined) {
      throw new SwapKitError("helpers_chain_rpc_connection_failed", { address, chain: Chain.Ton, wallet });
    }
    if (!isValid) throw invalidSignatureError({ address, chain: Chain.Ton, wallet });

    return {
      address: signerAddress.toRawString(),
      domain,
      payload: { text: message, type: "text" as const },
      signature,
      timestamp,
      walletStateInit,
    };
  };
}

// CIP-8, as CIP-30 `signData`: the hex COSE_Sign1 and the COSE_Key needed to check it.
export function createCardanoMessageSigner({
  address,
  signData,
  wallet,
}: SignerParams & { signData?: (message: Uint8Array) => Promise<Partial<CardanoMessageSignature> | undefined> }) {
  if (!signData) return undefined;

  return async (message: string) => {
    const { key, signature } = (await signData(new TextEncoder().encode(message))) ?? {};
    const { verifyCardanoSignedMessage } = await import("@swapkit/toolboxes/cardano");
    if (!(key && signature && (await verifyCardanoSignedMessage({ address, message, publicKey: key, signature })))) {
      throw invalidSignatureError({ address, chain: Chain.Cardano, wallet });
    }

    return { key, signature };
  };
}
