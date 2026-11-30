import { hex } from "@scure/base";
import { Chain, type EVMChain, EVMChains, prepareNetworkSwitch, SwapKitError, WalletOption } from "@swapkit/helpers";
import type { SolanaProvider } from "@swapkit/toolboxes/solana";
import type { TronTransaction } from "@swapkit/toolboxes/tron";
import { Transaction } from "@swapkit/utxo-signer";
import type { Eip1193Provider } from "ethers";
import { getUtxoScriptTypeParams } from "../helpers/utxoScriptType";
import type { TrustWalletProvider, TrustWalletSolanaTransaction } from "./types";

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

function transactionFailedError(chain: Chain, error: string) {
  return new SwapKitError("core_transaction_failed", { chain, error, wallet: WalletOption.TRUSTWALLET_WEB });
}

export function isEvmChain(chain: Chain): chain is EVMChain {
  return (EVMChains as readonly Chain[]).includes(chain);
}

export async function requestEvmAccounts() {
  await getTrustWallet().request({ method: "eth_requestAccounts" });
}

export async function getEvmWalletMethods(chain: EVMChain) {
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
    disconnect: () => provider.send("wallet_revokePermissions", [{ eth_accounts: {} }]),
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
  const { PublicKey, VersionedTransaction } = await import("@solana/web3.js");
  const publicKey = new PublicKey(address);

  function messageOf(transaction: TrustWalletSolanaTransaction) {
    return hex.encode("version" in transaction ? transaction.message.serialize() : transaction.serializeMessage());
  }

  async function signTransaction<T extends TrustWalletSolanaTransaction>(transaction: T) {
    const requested = messageOf(transaction);
    const signed = await provider.signTransaction(transaction);

    if (messageOf(signed) !== requested) {
      throw transactionFailedError(Chain.Solana, "Trust Wallet signed a different transaction than the one requested");
    }

    if (transaction instanceof VersionedTransaction) {
      transaction.signatures = (signed as InstanceType<typeof VersionedTransaction>).signatures;
    } else if (signed !== transaction) {
      for (const { publicKey: signerKey, signature } of (
        signed as Exclude<T, InstanceType<typeof VersionedTransaction>>
      ).signatures) {
        if (signature) transaction.addSignature(signerKey, signature);
      }
    }

    return transaction;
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

  const tronWeb = provider.tronWeb;
  const address = tronWeb?.defaultAddress?.base58;
  if (!(tronWeb && address)) throw noAccountsError(Chain.Tron);

  const { getTronToolbox } = await import("@swapkit/toolboxes/tron");
  const signer = {
    getAddress: () => Promise.resolve(address),
    signTransaction: async (transaction: TronTransaction) => {
      const signed = await tronWeb.trx.sign(structuredClone(transaction));

      if (signed?.txID !== transaction.txID) {
        throw transactionFailedError(Chain.Tron, "Trust Wallet signed a different transaction than the one requested");
      }
      if (!signed.signature?.length) throw transactionFailedError(Chain.Tron, "Trust Wallet returned no signature");

      return { ...transaction, signature: signed.signature };
    },
  };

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
