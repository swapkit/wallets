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

      const evmProvider = getEvmProvider();

      // Trust rejects a second account request while one is pending, so each approval is asked for on its own.
      if (!evmProvider) missing.push(...evmChains);
      else if (evmChains.length > 0) {
        await requestEvmAccounts(evmProvider);
        // All EVM chains share one site permission, so it is revoked once instead of once per chain
        let revoked: Promise<unknown> | undefined;
        const disconnect = () => (revoked ??= revokeEvmPermissions(evmProvider));
        await Promise.all(
          evmChains.map(async (chain) =>
            addChain({ ...(await getEvmWalletMethods(chain, evmProvider, disconnect)), chain, walletType }),
          ),
        );
      }

      // A chain that fails to connect is left out so it does not take down the chains already approved
      let firstFailure: unknown;
      let failed = 0;
      for (const chain of filteredChains.filter((chain) => !isEvmChain(chain))) {
        try {
          const walletMethods = getNonEvmWalletMethods(chain);
          if (walletMethods) addChain({ ...(await walletMethods), chain, walletType });
          else missing.push(chain);
        } catch (error) {
          firstFailure ??= error;
          failed += 1;
        }
      }

      const connected = filteredChains.length - missing.length - failed;
      if (connected === 0 && firstFailure) throw firstFailure;
      if (connected === 0 && missing.length > 0) throw providersNotFoundError(missing);

      return true;
    },
  name: "connectTrustWallet",
  signingSupport: {
    ...Object.fromEntries(EVMChains.map((chain) => [chain, { direct: true, typedData: true }])),
    [Chain.Bitcoin]: { direct: true },
    [Chain.Solana]: { direct: true },
    [Chain.Ton]: { direct: true },
    [Chain.Tron]: { direct: true },
  },
  supportedChains: [...EVMChains, Chain.Bitcoin, Chain.Solana, Chain.Ton, Chain.Tron],
  walletType: WalletOption.TRUSTWALLET_WEB,
});

export const TRUSTWALLET_SUPPORTED_CHAINS = getWalletSupportedChains(trustwalletWallet);
