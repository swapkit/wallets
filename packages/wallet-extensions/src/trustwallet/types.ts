import type { PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import type { EthereumWindowProvider } from "@swapkit/helpers";

export type TrustWalletBtcAccount = { address: string; addressType?: string; publicKey?: string; purpose?: string };

export type TrustWalletBtcProvider = {
  getNetwork: () => string;
  requestAccounts: () => Promise<TrustWalletBtcAccount[]>;
  signPSBT: (params: { psbtHex: string; options?: { autoFinalized?: boolean } }) => Promise<string>;
};

export type TrustWalletSolanaTransaction = Transaction | VersionedTransaction;

export type TrustWalletSolanaProvider = {
  connect: () => Promise<{ publicKey?: PublicKey } | undefined>;
  disconnect: () => Promise<void>;
  publicKey: PublicKey | null;
  signTransaction: <T extends TrustWalletSolanaTransaction>(transaction: T) => Promise<T>;
};

export type TrustWalletTronProvider = {
  request: (args: { method: string; params?: unknown }) => Promise<{ code: number; message?: string }>;
  tronWeb?: { defaultAddress?: { base58?: string }; trx: { sign: (transaction: any) => Promise<any> } };
};

export type TrustWalletProvider = EthereumWindowProvider & {
  bitcoin?: TrustWalletBtcProvider;
  solana?: TrustWalletSolanaProvider;
  tronLink?: TrustWalletTronProvider;
};
