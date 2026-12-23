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

const DetailedScheme = { CIP8: "cip8", NEP413: "nep413", TonConnect: "tonConnect" } as const;
type DetailedScheme = (typeof DetailedScheme)[keyof typeof DetailedScheme];

export type MessageScheme = MessageSignatureScheme | DetailedScheme | "eip191";

export type SignatureField = { key: string; label: string; optional?: boolean; placeholder: string };

type SigningMethod = "signMessage" | "signNep413Message";

type SigningWallet =
  | (Pick<ChainWallet<Chain>, "chain" | "signing"> &
      Partial<Pick<ChainWallet<Chain>, "walletType">> &
      Partial<Record<SigningMethod, (message: string) => Promise<unknown>>>)
  | undefined;

const DETAILED_SCHEMES: Partial<Record<Chain, DetailedScheme>> = {
  [Chain.Cardano]: DetailedScheme.CIP8,
  [Chain.Near]: DetailedScheme.NEP413,
  [Chain.Ton]: DetailedScheme.TonConnect,
};

const DETAILED_SPECS: Record<
  DetailedScheme,
  { method: SigningMethod; fields: (SignatureField & { from?: string })[] }
> = {
  [DetailedScheme.CIP8]: {
    fields: [
      { from: "key", key: "publicKey", label: "Public key", placeholder: "COSE_Key returned with the signature" },
    ],
    method: "signMessage",
  },
  [DetailedScheme.NEP413]: {
    fields: [
      { key: "publicKey", label: "Public key", placeholder: "ed25519:…" },
      { key: "nonce", label: "Nonce", placeholder: "Base64 nonce the wallet signed" },
      { key: "recipient", label: "Recipient", placeholder: "App the wallet signed for" },
    ],
    method: "signNep413Message",
  },
  [DetailedScheme.TonConnect]: {
    fields: [
      { key: "domain", label: "Domain", placeholder: "App domain the wallet signed for" },
      { key: "timestamp", label: "Timestamp", placeholder: "Unix seconds the wallet signed at" },
      {
        key: "walletStateInit",
        label: "Wallet state init",
        optional: true,
        placeholder: "Needed if the wallet was never used",
      },
    ],
    method: "signMessage",
  },
};

const SCHEME_LABELS: Record<MessageScheme, string> = {
  [MessageSignatureScheme.BIP137]: "BIP-137",
  [MessageSignatureScheme.BIP322]: "BIP-322",
  [MessageSignatureScheme.ED25519]: "Ed25519",
  [MessageSignatureScheme.SuiPersonalMessage]: "Sui personal message",
  [MessageSignatureScheme.TIP191]: "TIP-191",
  [DetailedScheme.CIP8]: "CIP-8",
  [DetailedScheme.NEP413]: "NEP-413",
  [DetailedScheme.TonConnect]: "TON Connect",
  eip191: "EIP-191",
};

const VERIFIABLE_CHAINS: ReadonlySet<Chain> = new Set([
  ...Object.values(MessageSignatureSchemeChains).flat(),
  ...(Object.keys(DETAILED_SCHEMES) as Chain[]),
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
  const scheme = DETAILED_SCHEMES[chain];
  return scheme ? DETAILED_SPECS[scheme].fields.map(({ from: _, ...field }) => field) : [];
}

// Outside the keystore, only TON wallets that declare message signing get a detailed scheme.
function getDetailedSpec(wallet: NonNullable<SigningWallet>) {
  const scheme = DETAILED_SCHEMES[wallet.chain];
  const declared = scheme === DetailedScheme.TonConnect && wallet.signing?.message === true;
  if (!scheme || !(wallet.walletType === WalletOption.KEYSTORE || declared)) return undefined;
  const spec = DETAILED_SPECS[scheme];
  return typeof wallet[spec.method] === "function" ? spec : undefined;
}

export function canSignMessages(wallet: SigningWallet) {
  if (wallet && DETAILED_SCHEMES[wallet.chain]) return !!getDetailedSpec(wallet);
  if (typeof wallet?.signMessage !== "function") return false;
  return isEVMChain(wallet.chain) || wallet.signing?.message === true;
}

export async function signWithWallet(wallet: NonNullable<SigningWallet>, message: string) {
  const spec = getDetailedSpec(wallet);
  const sign = spec ? wallet[spec.method] : undefined;
  if (spec && sign) {
    const reply = (await sign(message)) as Record<string, unknown>;
    const fields = Object.fromEntries(spec.fields.map(({ from, key }) => [key, String(reply[from ?? key] ?? "")]));
    return { fields, signature: String(reply.signature ?? "") };
  }

  const signature = await wallet.signMessage?.(message);
  if (typeof signature !== "string") {
    throw new SwapKitError("core_wallet_sign_message_not_supported", { chain: wallet.chain });
  }
  return { signature };
}

export async function getMessageScheme(chain: Chain, address: string): Promise<MessageScheme | undefined> {
  if (isEVMChain(chain)) return "eip191";
  const detailedScheme = DETAILED_SCHEMES[chain];
  if (detailedScheme) return detailedScheme;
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
    case DetailedScheme.TonConnect: {
      const { domain, timestamp, walletStateInit } = fields;
      if (!domain || !timestamp || !/^\d+$/.test(timestamp)) return false;
      const { verifyTonSignedData } = await import("@swapkit/toolboxes/ton");
      return verifyTonSignedData({ ...params, domain, timestamp: Number(timestamp), walletStateInit });
    }
    case DetailedScheme.CIP8: {
      if (!fields.publicKey) return false;
      const { verifyCardanoSignedMessage } = await import("@swapkit/toolboxes/cardano");
      return verifyCardanoSignedMessage({ ...params, publicKey: fields.publicKey });
    }
    case DetailedScheme.NEP413: {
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

// valid is undefined when the check could not be done, for example because no node answered
export async function verifySignedMessage({ chain, ...params }: VerifyParams & { chain: Chain }) {
  const scheme = await getMessageScheme(chain, params.address);
  return { scheme, valid: await verifyWithScheme(chain, scheme, params) };
}

export const VERIFY_FAILED = "Couldn’t verify the signature. Try again.";
const SIGN_FAILED = "Your wallet couldn’t sign the message. Try again.";

export function getUncheckedText(chain: Chain, fields: Record<string, string | undefined> = {}) {
  if (chain === Chain.Sui) {
    return "Couldn’t verify the signature. zkLogin, multisig and passkey accounts can’t be checked here.";
  }
  if (chain === Chain.Ton && !fields.walletStateInit) {
    return "Couldn’t verify the signature without the wallet state init. Add the one returned with it, or try again.";
  }
  return VERIFY_FAILED;
}

export function getSignMessageErrorText(error: unknown) {
  if (isUserRejection(error)) return "You rejected the signature in your wallet.";

  const errorKey = getErrorKey(error);
  const infoMessage = (error as { info?: { message?: unknown } } | null)?.info?.message;
  if (errorKey === "wallet_ledger_signing_error" && typeof infoMessage === "string" && infoMessage) return infoMessage;
  if (errorKey === "helpers_chain_rpc_connection_failed") {
    return "Your wallet signed the message, but the signature couldn’t be checked because the network didn’t answer. Try again.";
  }
  if (errorKey?.startsWith("wallet_ledger_")) {
    return "Your Ledger couldn’t sign the message. Check it is unlocked with the app for this chain open, then try again.";
  }
  return SIGN_FAILED;
}
