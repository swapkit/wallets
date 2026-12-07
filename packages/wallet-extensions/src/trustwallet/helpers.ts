import { hex } from "@scure/base";
import { Chain, type EVMChain, prepareNetworkSwitch, SKConfig, SwapKitError, WalletOption } from "@swapkit/helpers";
import type { SolanaProvider } from "@swapkit/toolboxes/solana";
import { Transaction } from "@swapkit/utxo-signer";
import type { Eip1193Provider } from "ethers";
import { applySolanaSignatures, type SolanaTransaction, solanaMessageOf } from "../helpers/solanaSigner";
import { getTonConnectWallet } from "../helpers/tonConnect";
import { createTronSigner } from "../helpers/tronSigner";
import { getUtxoScriptTypeParams } from "../helpers/utxoScriptType";
import type { TonConnectBridge } from "../types";
import type {
  TrustWalletBtcProvider,
  TrustWalletProvider,
  TrustWalletSolanaProvider,
  TrustWalletTronProvider,
} from "./types";

const TRON_USER_REJECTED = 4001;

type WalletMethodsWithAddress = Record<string, unknown> & { address: string };

function getTrustWallet() {
  const wallet = window.trustwallet as TrustWalletProvider | undefined;
  if (!wallet) throw new SwapKitError("wallet_evm_extensions_not_found");
  return wallet;
}

// A name alone is not enough: the provider only counts when it has the method the connection starts with
function usable<T>(candidate: unknown, method: string) {
  return typeof (candidate as Record<string, unknown> | undefined)?.[method] === "function"
    ? (candidate as T)
    : undefined;
}

function getEvmProvider() {
  const wallet = getTrustWallet();
  return usable<Eip1193Provider>(wallet, "request") ?? usable<Eip1193Provider>(wallet.ethereum, "request");
}

export function hasEvmProvider() {
  return !!getEvmProvider();
}

export function providersNotFoundError(chains: Chain[]) {
  return new SwapKitError({
    errorKey: "wallet_provider_not_found",
    info: { chains, injected: Object.keys(getTrustWallet()), wallet: WalletOption.TRUSTWALLET_WEB },
  });
}

function requireEvmProvider() {
  const provider = getEvmProvider();
  if (!provider) throw providersNotFoundError([]);
  return provider;
}

function noAccountsError(chain: Chain) {
  return new SwapKitError("core_wallet_connection_not_found", { chain, wallet: WalletOption.TRUSTWALLET_WEB });
}

export async function requestEvmAccounts() {
  await requireEvmProvider().request({ method: "eth_requestAccounts" });
}

export function revokeEvmPermissions() {
  return requireEvmProvider().request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
}

export async function getEvmWalletMethods(chain: EVMChain, disconnect: () => Promise<unknown>) {
  const { BrowserProvider } = await import("ethers");
  const { getEvmToolboxAsync } = await import("@swapkit/toolboxes/evm");

  const provider = new BrowserProvider(requireEvmProvider(), "any");
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const toolbox = await getEvmToolboxAsync(chain, { provider, signer });

  return {
    ...prepareNetworkSwitch({
      chain,
      provider,
      toolbox: { ...toolbox, getBalance: () => toolbox.getBalance(address) },
    }),
    address,
    disconnect,
  };
}

async function getBitcoinWalletMethods(provider: TrustWalletBtcProvider) {
  const accounts = await provider.requestAccounts();
  const address = accounts.find(({ purpose }) => !purpose || purpose === "payment")?.address;
  if (!address) throw noAccountsError(Chain.Bitcoin);

  const { getUtxoToolbox } = await import("@swapkit/toolboxes/utxo");

  async function signTransaction(tx: InstanceType<typeof Transaction>) {
    const signedPsbt = await provider.signPSBT({
      options: { autoFinalized: false },
      psbtHex: hex.encode(tx.toPSBT(0)),
    });
    return Transaction.fromPSBT(decodePsbt(signedPsbt));
  }

  const signer = { getAddress: () => Promise.resolve(address), signTransaction };
  const toolbox = getUtxoToolbox(Chain.Bitcoin, {
    ...(await getUtxoScriptTypeParams({ address, chain: Chain.Bitcoin })),
    signer,
  });

  return { ...toolbox, address };
}

// Trust answers signPSBT in base64 even though it takes hex
function decodePsbt(psbt: string) {
  if (/^[0-9a-f]+$/i.test(psbt)) return hex.decode(psbt);
  return Uint8Array.from(atob(psbt), (char) => char.charCodeAt(0));
}

async function getSolanaWalletMethods(provider: TrustWalletSolanaProvider) {
  const connection = await provider.connect();
  const address = provider.publicKey?.toString() ?? connection?.publicKey?.toString();
  if (!address) throw noAccountsError(Chain.Solana);

  const { getSolanaToolbox } = await import("@swapkit/toolboxes/solana");
  const { PublicKey } = await import("@solana/web3.js");
  const publicKey = new PublicKey(address);

  async function signTransaction<T extends SolanaTransaction>(transaction: T) {
    const requested = solanaMessageOf(transaction);
    const signed = await provider.signTransaction(transaction);

    return applySolanaSignatures({
      requested,
      signed,
      transaction,
      wallet: WalletOption.TRUSTWALLET_WEB,
      walletName: "Trust Wallet",
    });
  }

  const signer: SolanaProvider = {
    connect: () => Promise.resolve({ publicKey }),
    disconnect: () => provider.disconnect(),
    publicKey,
    signTransaction,
  };

  return { ...getSolanaToolbox({ signer }), address };
}

async function getTronWalletMethods(provider: TrustWalletTronProvider) {
  const response = await provider.request({ method: "tron_requestAccounts" });

  if (response?.code === TRON_USER_REJECTED) {
    throw new SwapKitError("wallet_connection_rejected_by_user", {
      chain: Chain.Tron,
      wallet: WalletOption.TRUSTWALLET_WEB,
    });
  }
  // Trust answers nothing when no account was granted, and defaultAddress can still hold an old one
  if (response?.code !== 200) {
    throw new SwapKitError({
      errorKey: "core_wallet_connection_failed",
      info: {
        chain: Chain.Tron,
        code: response?.code,
        message: response?.message,
        wallet: WalletOption.TRUSTWALLET_WEB,
      },
    });
  }

  const tronWeb = provider.tronWeb;
  const address = tronWeb?.defaultAddress?.base58;
  if (!(tronWeb && address)) throw noAccountsError(Chain.Tron);

  const { getTronToolbox } = await import("@swapkit/toolboxes/tron");
  const signer = createTronSigner({
    address,
    tronWeb,
    wallet: WalletOption.TRUSTWALLET_WEB,
    walletName: "Trust Wallet",
  });

  return { ...getTronToolbox({ signer }), address };
}

function getTonWalletMethods(bridge: TonConnectBridge) {
  return getTonConnectWallet({
    bridge,
    mainnetOnlyError: () =>
      new SwapKitError({
        errorKey: "wallet_chain_not_supported",
        info: { chain: Chain.Ton, reason: "Only mainnet is supported", wallet: WalletOption.TRUSTWALLET_WEB },
      }),
    noAccountError: () => noAccountsError(Chain.Ton),
    wallet: WalletOption.TRUSTWALLET_WEB,
  });
}

// Resolves to nothing when this Trust Wallet does not inject the chain, so the caller can leave it out
export function getNonEvmWalletMethods(chain: Chain): Promise<WalletMethodsWithAddress> | undefined {
  const wallet = getTrustWallet();

  switch (chain) {
    case Chain.Bitcoin: {
      const provider = usable<TrustWalletBtcProvider>(wallet.bitcoin, "requestAccounts");
      return provider && getBitcoinWalletMethods(provider);
    }
    case Chain.Solana: {
      const provider = usable<TrustWalletSolanaProvider>(wallet.solana, "connect");
      return provider && getSolanaWalletMethods(provider);
    }
    case Chain.Ton: {
      const bridge = usable<TonConnectBridge>(wallet.tonBridge, "connect");
      const hasManifest = !!SKConfig.get("integrations").tonConnect?.manifestUrl;
      return bridge && hasManifest ? getTonWalletMethods(bridge) : undefined;
    }
    case Chain.Tron: {
      const provider =
        usable<TrustWalletTronProvider>(wallet.tronLink, "request") ??
        usable<TrustWalletTronProvider>(wallet.tron, "request");
      return provider && getTronWalletMethods(provider);
    }
    default:
      throw new SwapKitError({
        errorKey: "wallet_chain_not_supported",
        info: { chain, wallet: WalletOption.TRUSTWALLET_WEB },
      });
  }
}
