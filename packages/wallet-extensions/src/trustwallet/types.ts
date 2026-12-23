import type { PublicKey } from "@solana/web3.js";
import type { EthereumWindowProvider } from "@swapkit/helpers";
import type { SolanaTransaction } from "../helpers/solanaSigner";
import type { TronWebSigner } from "../helpers/tronSigner";

export type TrustWalletBtcAccount = { address: string; addressType?: string; publicKey?: string; purpose?: string };

export type TrustWalletBtcProvider = {
  getNetwork: () => string;
  requestAccounts: () => Promise<TrustWalletBtcAccount[]>;
  signPSBT: (params: { psbtHex: string; options?: { autoFinalized?: boolean } }) => Promise<string>;
};

export type TrustWalletSolanaProvider = {
  connect: () => Promise<{ publicKey?: PublicKey } | undefined>;
  disconnect: () => Promise<void>;
  publicKey: PublicKey | null;
  signMessage?: (message: Uint8Array) => Promise<{ signature: Uint8Array } | undefined>;
  signTransaction: <T extends SolanaTransaction>(transaction: T) => Promise<T>;
};

export type TrustWalletTronProvider = {
  request: (args: { method: string; params?: unknown }) => Promise<{ code: number; message?: string } | undefined>;
  tronWeb?: {
    defaultAddress?: { base58?: string };
    trx: TronWebSigner["trx"] & { signMessageV2?: (message: string) => Promise<string> };
  };
};

// The extension is the EVM provider itself; the mobile app browser injects a holder with one provider per chain
export type TrustWalletProvider = Partial<EthereumWindowProvider> & {
  bitcoin?: TrustWalletBtcProvider;
  ethereum?: EthereumWindowProvider;
  solana?: TrustWalletSolanaProvider;
  tron?: TrustWalletTronProvider;
  tronLink?: TrustWalletTronProvider;
};
