import {
  Chain,
  type ChainWallet,
  EVMChains,
  MessageSignatureScheme,
  MessageSignatureSchemeChains,
  SwapKitError,
  WalletOption,
} from "@swapkit/helpers";
import { getErrorKey } from "../../../lib/api-errors";
import { isUserRejection } from "../../../lib/user-rejection";

// Schemes whose signature covers more than the message, so verifying needs the extra fields the wallet returned.
const SignedDataScheme = { CIP8: "cip8", NEP413: "nep413", TonSignData: "tonSignData" } as const;
type SignedDataScheme = (typeof SignedDataScheme)[keyof typeof SignedDataScheme];

export type MessageScheme = MessageSignatureScheme | SignedDataScheme | "eip191";

export type SignatureField = { key: string; label: string; placeholder: string };

type SignedDataMethod = "signData" | "signNep413Message";

type SigningWallet =
  | (Pick<ChainWallet<Chain>, "chain" | "signing" | "signMessage"> &
      Partial<Pick<ChainWallet<Chain>, "walletType">> &
      Partial<Record<SignedDataMethod, (message: string) => Promise<Record<string, unknown>>>>)
  | undefined;

const SIGNED_DATA_SCHEMES: Partial<Record<Chain, SignedDataScheme>> = {
  [Chain.Cardano]: SignedDataScheme.CIP8,
  [Chain.Near]: SignedDataScheme.NEP413,
  [Chain.Ton]: SignedDataScheme.TonSignData,
};

// `from` names the field in the wallet's reply when it differs from `key`.
const SIGNED_DATA_SPECS: Record<
  SignedDataScheme,
  { method: SignedDataMethod; fields: (SignatureField & { from?: string })[] }
> = {
  [SignedDataScheme.CIP8]: {
    fields: [
      { from: "key", key: "publicKey", label: "Public key", placeholder: "COSE_Key returned with the signature" },
    ],
    method: "signData",
  },
  [SignedDataScheme.NEP413]: {
    fields: [
      { key: "publicKey", label: "Public key", placeholder: "ed25519:…" },
      { key: "nonce", label: "Nonce", placeholder: "Base64 nonce the wallet signed" },
      { key: "recipient", label: "Recipient", placeholder: "App the wallet signed for" },
    ],
    method: "signNep413Message",
  },
  [SignedDataScheme.TonSignData]: {
    fields: [
      { key: "domain", label: "Domain", placeholder: "App domain the wallet signed for" },
      { key: "timestamp", label: "Timestamp", placeholder: "Unix seconds the wallet signed at" },
    ],
    method: "signData",
  },
};

const SCHEME_LABELS: Record<MessageScheme, string> = {
  [MessageSignatureScheme.BIP137]: "BIP-137",
  [MessageSignatureScheme.BIP322]: "BIP-322",
  [MessageSignatureScheme.ED25519]: "Ed25519",
  [MessageSignatureScheme.SuiPersonalMessage]: "Sui personal message",
  [MessageSignatureScheme.TIP191]: "TIP-191",
  [SignedDataScheme.CIP8]: "CIP-8",
  [SignedDataScheme.NEP413]: "NEP-413",
  [SignedDataScheme.TonSignData]: "TON signData",
  eip191: "EIP-191",
};

const VERIFIABLE_CHAINS: ReadonlySet<Chain> = new Set([
  ...Object.values(MessageSignatureSchemeChains).flat(),
  ...(Object.keys(SIGNED_DATA_SCHEMES) as Chain[]),
]);

function isEVMChain(chain: Chain) {
  return (EVMChains as readonly Chain[]).includes(chain);
}

export function getSchemeLabel(scheme: MessageScheme) {
  return SCHEME_LABELS[scheme];
}

export function canVerifyMessages(chain: Chain) {
  return VERIFIABLE_CHAINS.has(chain);
}

export function getSignatureFields(chain: Chain): SignatureField[] {
  const scheme = SIGNED_DATA_SCHEMES[chain];
  return scheme
    ? SIGNED_DATA_SPECS[scheme].fields.map(({ key, label, placeholder }) => ({ key, label, placeholder }))
    : [];
}

// Only the keystore signs the extra-field schemes for now.
function getSignedDataSpec(wallet: NonNullable<SigningWallet>) {
  const scheme = SIGNED_DATA_SCHEMES[wallet.chain];
  if (!scheme || wallet.walletType !== WalletOption.KEYSTORE) return undefined;
  const spec = SIGNED_DATA_SPECS[scheme];
  return typeof wallet[spec.method] === "function" ? spec : undefined;
}

// EVM wallets sign EIP-191 text without declaring it; every other chain must declare the `message` capability.
export function canSignMessages(wallet: SigningWallet) {
  if (wallet && SIGNED_DATA_SCHEMES[wallet.chain]) return !!getSignedDataSpec(wallet);
  if (typeof wallet?.signMessage !== "function") return false;
  return isEVMChain(wallet.chain) || wallet.signing?.message === true;
}

export async function signWithWallet(wallet: NonNullable<SigningWallet>, message: string) {
  const spec = getSignedDataSpec(wallet);
  const sign = spec ? wallet[spec.method] : undefined;
  if (spec && sign) {
    const reply = await sign(message);
    const fields = Object.fromEntries(spec.fields.map(({ from, key }) => [key, String(reply[from ?? key] ?? "")]));
    return { fields, signature: String(reply.signature ?? "") };
  }
  if (!wallet.signMessage) {
    throw new SwapKitError("core_wallet_sign_message_not_supported", { chain: wallet.chain });
  }
  return { signature: await wallet.signMessage(message) };
}

export async function getMessageScheme(chain: Chain, address: string): Promise<MessageScheme | undefined> {
  if (isEVMChain(chain)) return "eip191";
  const signedDataScheme = SIGNED_DATA_SCHEMES[chain];
  if (signedDataScheme) return signedDataScheme;
  if (chain === Chain.Solana) return MessageSignatureScheme.ED25519;
  if (chain === Chain.Sui) return MessageSignatureScheme.SuiPersonalMessage;
  if (chain === Chain.Tron) return MessageSignatureScheme.TIP191;

  const { getBitcoinMessageSignatureScheme, isBIP137Chain } = await import("@swapkit/toolboxes/utxo");
  if (!isBIP137Chain(chain)) return undefined;
  return getBitcoinMessageSignatureScheme(address, chain) ?? MessageSignatureScheme.BIP137;
}

type VerifyParams = { address: string; message: string; signature: string; fields?: Record<string, string> };

async function verifyWithScheme(chain: Chain, scheme: MessageScheme | undefined, verifyParams: VerifyParams) {
  const { fields = {}, ...params } = verifyParams;

  switch (scheme) {
    case MessageSignatureScheme.ED25519: {
      const { verifySolanaSignedMessage } = await import("@swapkit/toolboxes/solana");
      return verifySolanaSignedMessage(params);
    }
    case MessageSignatureScheme.SuiPersonalMessage: {
      const { verifySuiSignedMessage } = await import("@swapkit/toolboxes/sui");
      return verifySuiSignedMessage(params);
    }
    case MessageSignatureScheme.TIP191: {
      const { verifyTronSignedMessage } = await import("@swapkit/toolboxes/tron");
      return verifyTronSignedMessage(params);
    }
    case SignedDataScheme.TonSignData: {
      const { domain, timestamp } = fields;
      if (!domain || !timestamp || !/^\d+$/.test(timestamp)) return false;
      const { verifyTonSignedData } = await import("@swapkit/toolboxes/ton");
      return verifyTonSignedData({ ...params, domain, timestamp: Number(timestamp) });
    }
    case SignedDataScheme.CIP8: {
      if (!fields.publicKey) return false;
      const { verifyCardanoSignedMessage } = await import("@swapkit/toolboxes/cardano");
      return verifyCardanoSignedMessage({ ...params, publicKey: fields.publicKey });
    }
    case SignedDataScheme.NEP413: {
      const { nonce, publicKey, recipient } = fields;
      if (!nonce || !publicKey || !recipient) return false;
      const { verifyNearSignedMessage } = await import("@swapkit/toolboxes/near");
      const { address, message, signature } = params;
      return verifyNearSignedMessage({ accountId: address, message, nonce, publicKey, recipient, signature });
    }
    case MessageSignatureScheme.BIP322: {
      const { verifyBIP322SignedMessage } = await import("@swapkit/toolboxes/utxo");
      return verifyBIP322SignedMessage(params);
    }
    case MessageSignatureScheme.BIP137: {
      const { verifyBitcoinSignedMessage } = await import("@swapkit/toolboxes/utxo");
      return verifyBitcoinSignedMessage({ ...params, chain });
    }
    default:
      return false;
  }
}

export async function verifySignedMessage({ chain, ...params }: VerifyParams & { chain: Chain }) {
  const scheme = await getMessageScheme(chain, params.address);
  return { scheme, valid: await verifyWithScheme(chain, scheme, params) };
}

const SIGN_FAILED = "Your wallet couldn’t sign the message. Try again.";

export function getSignMessageErrorText(error: unknown) {
  if (isUserRejection(error)) return "You rejected the signature in your wallet.";

  const errorKey = getErrorKey(error);
  const infoMessage = (error as { info?: { message?: unknown } } | null)?.info?.message;
  if (errorKey === "wallet_ledger_signing_error" && typeof infoMessage === "string" && infoMessage) return infoMessage;
  if (errorKey?.startsWith("wallet_ledger_")) {
    return "Your Ledger couldn’t sign the message. Check it is unlocked with the app for this chain open, then try again.";
  }
  return SIGN_FAILED;
}
