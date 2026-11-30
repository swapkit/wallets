import {
  Chain,
  type EVMChain,
  EVMChains,
  filterSupportedChains,
  type GenericTransferParams,
  prepareNetworkSwitch,
  SwapKitError,
  WalletOption,
} from "@swapkit/helpers";
import type { TONTransactionInput } from "@swapkit/toolboxes/ton";
import { createWallet, getWalletSupportedChains } from "@swapkit/wallet-core";
import type { Eip1193Provider } from "ethers";
import type { ExtensionWallet } from "../walletTypes";

export type TrustWalletTonProvider = {
  adapter: { handler: (request: { method: string; params?: unknown }) => Promise<unknown>; strategy: string };
  version: string;
  send(method: string, params?: unknown): Promise<unknown>;
  disconnect(): void;
  isConnected(): boolean;
};

export const trustwalletWallet: ExtensionWallet<"connectTrustWallet"> = createWallet({
  connect: ({ addChain, walletType, supportedChains }) =>
    async function connectTrustWallet(chains: Chain[]) {
      const filteredChains = filterSupportedChains({ chains, supportedChains, walletType });
      // Trust rejects a second eth_requestAccounts while one is pending, so ask once before connecting chains in parallel.
      if (filteredChains.some((chain) => chain !== Chain.Ton)) await requestEvmAccounts();

      await Promise.all(
        filteredChains.map(async (chain) => {
          if (chain === Chain.Ton) {
            const walletMethods = await connectTon();
            addChain({ ...walletMethods, chain, walletType });
          } else {
            const walletMethods = await connectEvm(chain as EVMChain);
            addChain({ ...walletMethods, chain, walletType });
          }
        }),
      );

      return true;
    },
  name: "connectTrustWallet",
  signingSupport: {
    ...Object.fromEntries(EVMChains.map((chain) => [chain, { direct: true, typedData: true }])),
    // Ton: no signer wired
  },
  supportedChains: [...EVMChains, Chain.Ton],
  walletType: WalletOption.TRUSTWALLET_WEB,
});

async function connectTon() {
  const tonProvider = (window.trustwallet as any)?.ton as TrustWalletTonProvider;
  if (!tonProvider?.adapter?.handler) {
    throw new SwapKitError("wallet_evm_extensions_not_found");
  }

  const result = (await tonProvider.send("ton_requestAccounts", {})) as string[];
  const address = result?.[0];

  if (!address) {
    throw new SwapKitError("core_wallet_connection_not_found");
  }

  const { getTONToolbox } = await import("@swapkit/toolboxes/ton");
  const toolbox = getTONToolbox();

  async function sendTonTransaction(transaction: TONTransactionInput) {
    const validUntil = Math.floor(Date.now() / 1000) + 300;
    const messages = Array.isArray(transaction) ? transaction : transaction.messages;

    const txResult = (await tonProvider.send("ton_sendTransaction", [
      { from: address, messages, network: "-239", valid_until: validUntil },
    ])) as string;

    if (!txResult) throw new SwapKitError("core_transaction_failed");

    return txResult;
  }

  async function transfer(params: GenericTransferParams) {
    const transaction = await toolbox.createTransaction({ ...params, sender: address });
    return sendTonTransaction(transaction);
  }

  function signAndBroadcastTransaction(transaction: TONTransactionInput) {
    return sendTonTransaction(transaction);
  }

  return { ...toolbox, address, getBalance: () => toolbox.getBalance(address), signAndBroadcastTransaction, transfer };
}

function getEvmProvider() {
  const walletProvider = window.trustwallet as Eip1193Provider | undefined;
  if (!walletProvider) throw new SwapKitError("wallet_evm_extensions_not_found");
  return walletProvider;
}

async function requestEvmAccounts() {
  await getEvmProvider().request({ method: "eth_requestAccounts" });
}

async function connectEvm(chain: EVMChain) {
  const walletProvider = getEvmProvider();

  const { BrowserProvider } = await import("ethers");
  const { getEvmToolboxAsync } = await import("@swapkit/toolboxes/evm");

  const provider = new BrowserProvider(walletProvider, "any");
  const signer = await provider.getSigner();
  const address = await signer.getAddress();

  const toolbox = await getEvmToolboxAsync(chain, { provider, signer });

  const disconnect = () => provider.send("wallet_revokePermissions", [{ eth_accounts: {} }]);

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

export const TRUSTWALLET_SUPPORTED_CHAINS = getWalletSupportedChains(trustwalletWallet);
