import { Chain, EVMChains, filterSupportedChains, WalletOption } from "@swapkit/helpers";
import { createWallet, getWalletSupportedChains } from "@swapkit/wallet-core";
import { isEvmChain } from "../helpers/evmChain";
import type { ExtensionWallet } from "../walletTypes";
import {
  getEvmProvider,
  getEvmWalletMethods,
  getNonEvmWalletMethods,
  providersNotFoundError,
  requestEvmAccounts,
  revokeEvmPermissions,
} from "./helpers";

export type {
  TrustWalletBtcProvider,
  TrustWalletProvider,
  TrustWalletSolanaProvider,
  TrustWalletTronProvider,
} from "./types";

export const trustwalletWallet: ExtensionWallet<"connectTrustWallet"> = createWallet({
  connect: ({ addChain, walletType, supportedChains }) =>
    async function connectTrustWallet(chains: Chain[]) {
      const filteredChains = filterSupportedChains({ chains, supportedChains, walletType });
      const evmChains = filteredChains.filter(isEvmChain);
      // Chains this Trust Wallet does not inject are left out, so the rest still connect
      const missing: Chain[] = [];
      const failures: unknown[] = [];
      let connected = 0;

      const evmProvider = getEvmProvider();

      // Trust rejects a second account request while one is pending, so each approval is asked for on its own.
      if (!evmProvider) missing.push(...evmChains);
      else if (evmChains.length > 0) {
        await requestEvmAccounts(evmProvider);
        // All EVM chains share one site permission, so it is revoked once instead of once per chain
        let revoked: Promise<unknown> | undefined;
        const disconnect = () => (revoked ??= revokeEvmPermissions(evmProvider));
        await Promise.all(
          evmChains.map(async (chain) => {
            addChain({ ...(await getEvmWalletMethods(chain, evmProvider, disconnect)), chain, walletType });
            connected += 1;
          }),
        );
      }

      for (const chain of filteredChains.filter((chain) => !isEvmChain(chain))) {
        try {
          const walletMethods = getNonEvmWalletMethods(chain);
          if (walletMethods) {
            addChain({ ...(await walletMethods), chain, walletType });
            connected += 1;
          } else missing.push(chain);
        } catch (error) {
          failures.push(error);
        }
      }

      if (filteredChains.length > 0 && connected === 0) {
        throw failures.length > 0 ? failures[0] : providersNotFoundError(missing);
      }

      return true;
    },
  name: "connectTrustWallet",
  signingSupport: {
    ...Object.fromEntries(EVMChains.map((chain) => [chain, { direct: true, typedData: true }])),
    [Chain.Bitcoin]: { direct: true },
    [Chain.Solana]: { direct: true, message: true },
    [Chain.Tron]: { direct: true, message: true },
  },
  supportedChains: [...EVMChains, Chain.Bitcoin, Chain.Solana, Chain.Tron],
  walletType: WalletOption.TRUSTWALLET_WEB,
});

export const TRUSTWALLET_SUPPORTED_CHAINS = getWalletSupportedChains(trustwalletWallet);
