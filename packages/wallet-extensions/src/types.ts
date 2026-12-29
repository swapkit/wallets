import type { AminoSignResponse, StdSignature, StdSignDoc } from "@cosmjs/amino";
import type { Keplr } from "@keplr-wallet/types";
import type { EthereumWindowProvider } from "@swapkit/helpers";
// The offline-signer handles feed straight into the cosmos toolbox, whose 5.0.0
// client (backed by @swapkit/cosmos-signer) declares its own signer interfaces
// replacing the @cosmjs ones — type the handles with those.
import type { OfflineAminoSigner } from "@swapkit/toolboxes/cosmos";
import type { SolanaProvider } from "@swapkit/toolboxes/solana";
import type { StarknetToolboxParams } from "@swapkit/toolboxes/starknet";
import type { SubstrateInjectedExtension } from "@swapkit/toolboxes/substrate";
import type { Eip1193Provider } from "ethers";
import type { BitgetProviders } from "./bitget/types";
import type { Cip30Provider } from "./helpers/cip30";
import type { NearBrowserWalletProvider } from "./helpers/near";
import type { TronLinkWindow } from "./tronlink";

type StarknetAccount = NonNullable<Extract<StarknetToolboxParams, { signer?: unknown }>["signer"]>;

export type OkxStarknetProvider = { account?: StarknetAccount; enable: () => Promise<string[]> };

export type TonConnectEvent =
  | {
      event: "connect";
      payload: { items: { name: string; address?: string; network?: string; walletStateInit?: string }[] };
    }
  | { event: "connect_error"; payload: { code: number; message: string } };

export type TonConnectBridge = {
  connect: (
    protocolVersion: number,
    request: { manifestUrl: string; items: { name: string }[] },
  ) => Promise<TonConnectEvent>;
  restoreConnection: () => Promise<TonConnectEvent>;
  send: <Result = string>(request: {
    id: string;
    method: string;
    params: string[];
  }) => Promise<{ id: string; result?: Result; error?: { code: number; message: string } }>;
  deviceInfo?: { features?: (string | { name: string; types?: string[] })[] };
};

type Callback = (
  error: Error | null,
  result?: any, // https://github.com/vultisig/vultisig-windows/blob/baeb3e8099a0003404f9664c43b0183c26029041/clients/extension/src/utils/interfaces.ts#L11
) => void;

export type VultisigCosmosProvider = {
  request(request: { method: string; params?: any[] | Record<string, any> }, callback?: Callback): Promise<any>;
};

export type NoirWalletZcashProvider = {
  request(request: { method: string; params?: any[] }): Promise<any>;
  on(event: string, handler: (...args: any[]) => void): void;
  removeListener?(event: string, handler: (...args: any[]) => void): void;
  disconnect(): Promise<any>;
};

declare global {
  interface Window {
    injectedWeb3?: SubstrateInjectedExtension;
    talismanEth?: EthereumWindowProvider;
    $onekey?: import("./onekey/types").OneKeyProviders;
    braveSolana: any;
    coinbaseWalletExtension: EthereumWindowProvider;
    ethereum: EthereumWindowProvider;
    keplr: Keplr;
    trustwallet: import("./trustwallet").TrustWalletProvider;
    phantom: { solana: SolanaProvider };

    cardano?: Record<string, Cip30Provider | undefined>;

    noirwallet?: { isNoirWallet: boolean; version?: string; zcash: NoirWalletZcashProvider };

    vultisig?: {
      bitcoin: Eip1193Provider;
      bitcoincash: Eip1193Provider;
      dogecoin: Eip1193Provider;
      ethereum: Eip1193Provider;
      keplr: Keplr;
      cosmos: VultisigCosmosProvider;
      litecoin: Eip1193Provider;
      thorchain: Eip1193Provider;
      mayachain: Eip1193Provider;
      solana: SolanaProvider;
      polkadot: Eip1193Provider;
      ripple: Eip1193Provider;
      dash: Eip1193Provider;
      zcash: Eip1193Provider;
    };

    bitkeep?: Partial<BitgetProviders>;
    bitgetTonWallet?: { tonconnect: TonConnectBridge };

    okxwallet?:
      | {
          bitcoin: {
            connect: () => Promise<{ address: string; publicKey: string }>;
            disconnect: () => Promise<void>;
            getPublicKey?: () => Promise<string>;
            signMessage?: (message: string, type?: "ecdsa" | "bip322-simple") => Promise<string>;
            signPsbt: (psbtHex: string, { from, type }: { from: string; type: string }) => Promise<string>;
          };
          keplr: {
            enable: (chainId: string | string[]) => Promise<void>;
            signAmino: (
              chainId: string,
              signer: string,
              signDoc: StdSignDoc,
              signOptions: any,
            ) => Promise<AminoSignResponse>;
            signArbitrary: (chainId: string, signer: string, data: string | Uint8Array) => Promise<StdSignature>;
            verifyArbitrary: (
              chainId: string,
              signer: string,
              data: string | Uint8Array,
              signature: StdSignature,
            ) => Promise<boolean>;
            getOfflineSignerOnlyAmino: (chainId: string) => OfflineAminoSigner;
          };
          solana: SolanaProvider & {
            signMessage?: (message: Uint8Array, display?: "utf8") => Promise<{ signature?: Uint8Array } | undefined>;
          };
          starknet: OkxStarknetProvider;
          cardano: Cip30Provider;
          near: NearBrowserWalletProvider & {
            requestSignIn: (params?: {
              contractId?: string;
              methodNames?: string[];
            }) => Promise<{ accountId: string; accessKey?: any }>;
            requestSignTransactions: (params: { transactions: any[] }) => Promise<any>;
          };
          tronLink: {
            request: (args: { method: string; params?: any }) => Promise<any>;
            ready: boolean;
            tronWeb: {
              defaultAddress: { base58: string; hex: string };
              trx: {
                sign: (transaction: any) => Promise<any>;
                signMessageV2?: (message: string) => Promise<string>;
                sendRawTransaction: (signedTransaction: any) => Promise<any>;
                getAccount: (address: string) => Promise<any>;
                getBalance: (address: string) => Promise<number>;
              };
            };
          };
        }
      | EthereumWindowProvider;
    tronLink?: TronLinkWindow;
    okxTonWallet?: { tonconnect: TonConnectBridge };
  }
}
