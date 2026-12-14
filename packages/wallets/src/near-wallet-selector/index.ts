import type { NearConnectorOptions, NearWalletBase, SignAndSendTransactionParams } from "@hot-labs/near-connect";
import { Chain, filterSupportedChains, SKConfig, SwapKitError, WalletOption } from "@swapkit/helpers";
import { getNearToolbox, type NearSigner } from "@swapkit/toolboxes/near";
import { createWallet, getWalletSupportedChains } from "@swapkit/wallet-core";

/** Options for NEAR Connect. The network is always mainnet. */
export type NearConnectOptions = Omit<NearConnectorOptions, "network">;

// NEAR Connect wallets build, sign and send the transaction themselves from the receiver and the actions, so the
// toolbox's sign-only path is refused and the toolbox falls back to `signAndSendTransaction`.
function createNearSigner(wallet: NearWalletBase): NearSigner {
  return {
    getAddress: async () => {
      const [account] = await wallet.getAccounts({ network: "mainnet" });

      if (!account?.accountId) {
        throw new SwapKitError("wallet_connection_rejected_by_user");
      }

      return account.accountId;
    },

    getPublicKey: () => {
      throw new SwapKitError("wallet_near_method_not_supported");
    },

    signAndSendTransaction: ({ actions, receiverId, signerId }) => {
      if (!receiverId) {
        throw new SwapKitError("wallet_missing_params", { param: "receiverId", wallet: WalletOption.WALLET_SELECTOR });
      }

      // NEAR Connect reads each action by its fields (`nearActionsToConnectorActions`). Its types name the @near-js 2.x
      // Action class, which near-api-js 7 actions match in shape but not as a type.
      const connectorActions = actions as unknown as SignAndSendTransactionParams["actions"];

      return wallet.signAndSendTransaction({ actions: connectorActions, network: "mainnet", receiverId, signerId });
    },

    signDelegateAction: () => {
      throw new SwapKitError("wallet_near_method_not_supported");
    },

    signNep413Message: () => {
      throw new SwapKitError("wallet_near_method_not_supported");
    },

    signTransaction: () => {
      throw new SwapKitError("wallet_near_method_not_supported", {
        reason: "NEAR Connect wallets sign and send in one step",
        wallet: WalletOption.WALLET_SELECTOR,
      });
    },
  };
}

async function getWalletMethods(options?: NearConnectOptions) {
  const { NearConnector } = await import("@hot-labs/near-connect");
  const contractId = SKConfig.get("integrations")?.nearWalletSelector?.contractId;

  const connector = new NearConnector({
    ...(contractId ? { signIn: { contractId, methodNames: [] } } : {}),
    ...options,
    network: "mainnet",
  });

  // Reuse the wallet the user picked last time; otherwise NEAR Connect shows its wallet list.
  const rememberedWallet = await connector.wallet().catch(() => undefined);
  const wallet =
    rememberedWallet ??
    (await connector.connect().catch((error: unknown) => {
      throw new SwapKitError(
        { errorKey: "wallet_connection_rejected_by_user", info: { wallet: WalletOption.WALLET_SELECTOR } },
        error,
      );
    }));

  const signer = createNearSigner(wallet);
  const toolbox = await getNearToolbox({ signer });
  const address = await signer.getAddress();

  const disconnect = async () => {
    try {
      await connector.disconnect(wallet);
    } catch (error) {
      throw new SwapKitError("wallet_connection_rejected_by_user", error);
    }
  };

  return { ...toolbox, address, disconnect };
}

export const walletSelectorWallet = createWallet({
  connect: ({ addChain, supportedChains, walletType }) =>
    async function connectWalletSelector(chains: Chain[], options?: NearConnectOptions) {
      const filteredChains = filterSupportedChains({ chains, supportedChains, walletType });

      if (filteredChains.length === 0) {
        throw new SwapKitError("wallet_chain_not_supported", {
          chain: chains[0],
          wallet: WalletOption.WALLET_SELECTOR,
        });
      }

      const walletMethods = await getWalletMethods(options);

      addChain({ ...walletMethods, balance: [], chain: Chain.Near, walletType });

      return true;
    },
  name: "connectWalletSelector",
  signingSupport: { [Chain.Near]: { direct: true } },
  supportedChains: [Chain.Near],
  walletType: WalletOption.WALLET_SELECTOR,
});

export const WALLET_SELECTOR_SUPPORTED_CHAINS = getWalletSupportedChains(walletSelectorWallet);
