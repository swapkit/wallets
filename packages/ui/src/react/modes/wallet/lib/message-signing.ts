import {
  Chain,
  type ChainWallet,
  EVMChains,
  MessageSignatureScheme,
  MessageSignatureSchemeChains,
  SwapKitError,
} from "@swapkit/helpers";
import { getErrorKey } from "../../../lib/api-errors";
import { isUserRejection } from "../../../lib/user-rejection";

export type MessageScheme = MessageSignatureScheme | "eip191" | "tonSignData";

type SigningWallet =
  | (Pick<ChainWallet<Chain>, "chain" | "signing" | "signMessage"> & {
      signData?: (message: string) => Promise<{ domain: string; signature: string; timestamp: number }>;
    })
  | undefined;

const SCHEME_LABELS: Record<MessageScheme, string> = {
  [MessageSignatureScheme.BIP137]: "BIP-137",
  [MessageSignatureScheme.BIP322]: "BIP-322",
  [MessageSignatureScheme.ED25519]: "Ed25519",
  [MessageSignatureScheme.TIP191]: "TIP-191",
  eip191: "EIP-191",
  tonSignData: "TON Connect",
};

const VERIFIABLE_CHAINS: ReadonlySet<Chain> = new Set([
  ...Object.values(MessageSignatureSchemeChains).flat(),
  Chain.Ton,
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

// EVM wallets sign EIP-191 text without declaring it, TON wallets sign through `signData`, and every other chain must declare the `message` capability.
export function canSignMessages(wallet: SigningWallet) {
  if (wallet?.chain === Chain.Ton) return typeof wallet.signData === "function";
  if (typeof wallet?.signMessage !== "function") return false;
  return isEVMChain(wallet.chain) || wallet.signing?.message === true;
}

export async function signWithWallet(wallet: NonNullable<SigningWallet>, message: string) {
  if (wallet.chain === Chain.Ton && wallet.signData) {
    const { domain, signature, timestamp } = await wallet.signData(message);
    return { domain, signature, timestamp };
  }
  if (!wallet.signMessage) {
    throw new SwapKitError("core_wallet_sign_message_not_supported", { chain: wallet.chain });
  }
  return { signature: await wallet.signMessage(message) };
}

export async function getMessageScheme(chain: Chain, address: string): Promise<MessageScheme | undefined> {
  if (isEVMChain(chain)) return "eip191";
  if (chain === Chain.Solana) return MessageSignatureScheme.ED25519;
  if (chain === Chain.Tron) return MessageSignatureScheme.TIP191;
  if (chain === Chain.Ton) return "tonSignData";

  const { getBitcoinMessageSignatureScheme, isBIP137Chain } = await import("@swapkit/toolboxes/utxo");
  if (!isBIP137Chain(chain)) return undefined;
  return getBitcoinMessageSignatureScheme(address, chain) ?? MessageSignatureScheme.BIP137;
}

// TON Connect signatures cover the domain and time the wallet added, so they must be supplied to verify.
type VerifyParams = { address: string; message: string; signature: string; domain?: string; timestamp?: number };

async function verifyWithScheme(chain: Chain, scheme: MessageScheme | undefined, params: VerifyParams) {
  switch (scheme) {
    case MessageSignatureScheme.ED25519: {
      const { verifySolanaSignedMessage } = await import("@swapkit/toolboxes/solana");
      return verifySolanaSignedMessage(params);
    }
    case MessageSignatureScheme.TIP191: {
      const { verifyTronSignedMessage } = await import("@swapkit/toolboxes/tron");
      return verifyTronSignedMessage(params);
    }
    case "tonSignData": {
      const { domain, timestamp, ...rest } = params;
      if (!domain || timestamp === undefined) return false;
      const { verifyTonSignedData } = await import("@swapkit/toolboxes/ton");
      return verifyTonSignedData({ ...rest, domain, timestamp });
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
