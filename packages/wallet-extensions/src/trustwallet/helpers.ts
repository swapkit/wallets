import { hex } from "@scure/base";
import { Chain, type EVMChain, prepareNetworkSwitch, SwapKitError, WalletOption } from "@swapkit/helpers";
import type { SolanaProvider } from "@swapkit/toolboxes/solana";
import { Transaction } from "@swapkit/utxo-signer";
import type { Eip1193Provider } from "ethers";
import { applySolanaSignatures, type SolanaTransaction, solanaMessageOf } from "../helpers/solanaSigner";
import { createTronSigner } from "../helpers/tronSigner";
import { getUtxoScriptTypeParams } from "../helpers/utxoScriptType";
import type { TrustWalletProvider } from "./types";

const TRON_USER_REJECTED = 4001;

type WalletMethodsWithAddress = Record<string, unknown> & { address: string };

function getTrustWallet() {
  const wallet = window.trustwallet as TrustWalletProvider | undefined;
  if (!wallet) throw new SwapKitError("wallet_evm_extensions_not_found");
  return wallet;
}

function getChainProvider<Key extends "bitcoin" | "solana" | "tronLink">(key: Key, chain: Chain) {
  const provider = getTrustWallet()[key];
  if (!provider) throw new SwapKitError("wallet_provider_not_found", { chain, wallet: WalletOption.TRUSTWALLET_WEB });
  return provider as NonNullable<TrustWalletProvider[Key]>;
}

function noAccountsError(chain: Chain) {
  return new SwapKitError("core_wallet_connection_not_found", { chain, wallet: WalletOption.TRUSTWALLET_WEB });
}

export async function requestEvmAccounts() {
  await getTrustWallet().request({ method: "eth_requestAccounts" });
}

export function revokeEvmPermissions() {
  return getTrustWallet().request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
}

export async function getEvmWalletMethods(chain: EVMChain, disconnect: () => Promise<unknown>) {
  const { BrowserProvider } = await import("ethers");
  const { getEvmToolboxAsync } = await import("@swapkit/toolboxes/evm");

  const provider = new BrowserProvider(getTrustWallet() as Eip1193Provider, "any");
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

async function getBitcoinWalletMethods() {
  const provider = getChainProvider("bitcoin", Chain.Bitcoin);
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

async function getSolanaWalletMethods() {
  const provider = getChainProvider("solana", Chain.Solana);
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

async function getTronWalletMethods() {
  const provider = getChainProvider("tronLink", Chain.Tron);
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

export function getNonEvmWalletMethods(chain: Chain): Promise<WalletMethodsWithAddress> {
  switch (chain) {
    case Chain.Bitcoin:
      return getBitcoinWalletMethods();
    case Chain.Solana:
      return getSolanaWalletMethods();
    case Chain.Tron:
      return getTronWalletMethods();
    default:
      throw new SwapKitError({
        errorKey: "wallet_chain_not_supported",
        info: { chain, wallet: WalletOption.TRUSTWALLET_WEB },
      });
  }
}
