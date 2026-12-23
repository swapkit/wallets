import { hex } from "@scure/base";
import {
  type AssetValue,
  Chain,
  type EVMChain,
  type GenericTransferParams,
  getChainConfig,
  getRPCUrl,
  prepareNetworkSwitch,
  SwapKitError,
  WalletOption,
} from "@swapkit/helpers";
import type { TronSignedTransaction, TronSigner, TronTransaction } from "@swapkit/toolboxes/tron";
import { Transaction } from "@swapkit/utxo-signer";
import type { Eip1193Provider } from "ethers";
import {
  createBitcoinMessageSigner,
  createSolanaMessageSigner,
  createTronMessageSigner,
} from "../helpers/messageSigning";
import { getUtxoScriptTypeParams } from "../helpers/utxoScriptType";
import { getOkxSuiWallet } from "./sui";
import { getOkxTonWallet } from "./ton";

type WalletMethodsWithAddress = Record<string, unknown> & { address: string };
type OkxEvmProvider = Eip1193Provider & {
  send?: (method: string, params: unknown[]) => Promise<{ result?: string[] } | string[]>;
};

function getCosmosDenom(assetValue: AssetValue) {
  if (assetValue.chain === Chain.Cosmos && assetValue.isGasAsset) return "uatom";
  if (assetValue.chain === Chain.Cosmos && assetValue.symbol === "MUON") return "umuon";

  throw new SwapKitError("wallet_okx_chain_not_supported", {
    asset: assetValue.toString(),
    chain: Chain.Cosmos,
    reason: "OKX Wallet only transfers ATOM and MUON on Cosmos",
  });
}

const cosmosTransfer =
  (sender: string) =>
  async ({ recipient, assetValue, memo }: GenericTransferParams) => {
    const denom = getCosmosDenom(assetValue);

    if (!(window.okxwallet && "keplr" in window.okxwallet)) {
      throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Cosmos });
    }
    const { createSigningStargateClient, getDefaultChainFee } = await import("@swapkit/toolboxes/cosmos");

    const { keplr: wallet } = window.okxwallet;
    const offlineSigner = wallet?.getOfflineSignerOnlyAmino(getChainConfig(Chain.Cosmos).chainId);

    const rpcUrl = await getRPCUrl(Chain.Cosmos);
    const cosmJS = await createSigningStargateClient(rpcUrl, offlineSigner);

    const coins = [{ amount: assetValue.getBaseValue("string"), denom }];

    const { transactionHash } = await cosmJS.sendTokens(
      sender,
      recipient,
      coins,
      getDefaultChainFee(Chain.Cosmos),
      memo,
    );
    return transactionHash;
  };

async function getWeb3WalletMethods({
  walletProvider,
  chain,
}: {
  walletProvider: Eip1193Provider | undefined;
  chain: EVMChain;
}) {
  const { getEvmToolboxAsync, getFallbackProvider } = await import("@swapkit/toolboxes/evm");
  const { BrowserProvider } = await import("ethers");
  if (!walletProvider) throw new SwapKitError("wallet_okx_not_found");

  const provider = new BrowserProvider(walletProvider, "any");
  const signer = await provider.getSigner();
  // The wallet reads from whatever network it has active, so balances and fees come from the chain's own node
  const toolbox = await getEvmToolboxAsync(chain, { provider: getFallbackProvider(chain), signer });

  return prepareNetworkSwitch({ chain, provider, toolbox });
}

export async function getWalletMethods(chain: Chain): Promise<WalletMethodsWithAddress> {
  const { match, P } = await import("ts-pattern");

  return (
    match(chain)
      .with(
        P.union(
          Chain.Arbitrum,
          Chain.Arc,
          Chain.Aurora,
          Chain.Avalanche,
          Chain.Base,
          Chain.Berachain,
          Chain.BinanceSmartChain,
          Chain.Ethereum,
          Chain.Gnosis,
          Chain.Hyperevm,
          Chain.Monad,
          Chain.Optimism,
          Chain.Polygon,
          Chain.Robinhood,
          Chain.XLayer,
        ),
        async () => {
          if (!(window.okxwallet && ("request" in window.okxwallet || "send" in window.okxwallet))) {
            throw new SwapKitError("wallet_okx_not_found", { chain });
          }

          const walletProvider = window.okxwallet as OkxEvmProvider;
          const evmWallet = await getWeb3WalletMethods({ chain: chain as EVMChain, walletProvider });
          const response =
            "request" in walletProvider && typeof walletProvider.request === "function"
              ? await walletProvider.request({ method: "eth_requestAccounts" })
              : await walletProvider.send?.("eth_requestAccounts", []);
          const accounts = Array.isArray(response) ? response : response?.result;
          const [address] = accounts ?? [];

          if (!address) {
            throw new SwapKitError("wallet_okx_no_accounts", { chain });
          }

          return { ...evmWallet, address };
        },
      )
      .with(Chain.Bitcoin, async () => {
        if (!(window.okxwallet && "bitcoin" in window.okxwallet)) {
          throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Bitcoin });
        }

        const { getMissingSpendingMetadata, getNetworkForChain, getUtxoToolbox } = await import(
          "@swapkit/toolboxes/utxo"
        );

        const { bitcoin: wallet } = window.okxwallet;
        const connection = await wallet.connect();
        const address = connection.address;
        const publicKeyHex = (await wallet.getPublicKey?.()) ?? connection.publicKey;
        const publicKey = publicKeyHex ? hex.decode(publicKeyHex) : undefined;

        const signer = {
          getAddress: async () => Promise.resolve(address),
          signTransaction: async (tx: InstanceType<typeof Transaction>) => {
            // OKX does not add the redeemScript that nested SegWit (3...) inputs need to be finalized
            if (publicKey) {
              const network = getNetworkForChain(Chain.Bitcoin);
              for (const { index, ...metadata } of getMissingSpendingMetadata({
                chain: Chain.Bitcoin,
                network,
                publicKey,
                tx,
              })) {
                tx.updateInput(index, metadata);
              }
            }

            const psbtHex = hex.encode(tx.toPSBT(0));
            const signedPsbtHex = await wallet.signPsbt(psbtHex, { from: address, type: "list" });

            return Transaction.fromPSBT(hex.decode(signedPsbtHex));
          },
        };

        const toolbox = getUtxoToolbox(Chain.Bitcoin, {
          ...(await getUtxoScriptTypeParams({ address, chain: Chain.Bitcoin })),
          signer,
        });

        const signMessage = await createBitcoinMessageSigner({
          address,
          sign: wallet.signMessage && ((message: string) => wallet.signMessage?.(message, "ecdsa")),
          wallet: WalletOption.OKX,
        });

        return { ...toolbox, address, signing: { message: !!signMessage }, signMessage };
      })
      .with(Chain.Solana, async () => {
        if (!(window.okxwallet && "solana" in window.okxwallet)) {
          throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Solana });
        }

        const { getSolanaToolbox } = await import("@swapkit/toolboxes/solana");
        const provider = window.okxwallet.solana;
        const { publicKey } = await provider.connect();
        const toolbox = getSolanaToolbox({ signer: provider });
        const address = publicKey.toString();
        const signMessage = createSolanaMessageSigner({
          address,
          sign:
            provider.signMessage &&
            (async (bytes: Uint8Array) => (await provider.signMessage?.(bytes, "utf8"))?.signature),
          wallet: WalletOption.OKX,
        });

        return { ...toolbox, address, signing: { message: !!signMessage }, signMessage };
      })
      .with(Chain.Starknet, async () => {
        if (!(window.okxwallet && "starknet" in window.okxwallet)) {
          throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Starknet });
        }

        const { getStarknetToolbox } = await import("@swapkit/toolboxes/starknet");
        const provider = window.okxwallet.starknet;
        await provider.enable();
        const { account } = provider;

        if (!account) {
          throw new SwapKitError("wallet_okx_no_accounts", { chain: Chain.Starknet });
        }

        const toolbox = getStarknetToolbox({ signer: account, walletDeploysAccount: true });

        return { ...toolbox, address: account.address };
      })
      .with(Chain.Cardano, async () => {
        if (!(window.okxwallet && "cardano" in window.okxwallet)) {
          throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Cardano });
        }

        const api = await window.okxwallet.cardano.enable();
        const { CARDANO_MAINNET_NETWORK_ID, getCip30Toolbox } = await import("../helpers/cip30");

        if ((await api.getNetworkId()) !== CARDANO_MAINNET_NETWORK_ID) {
          throw new SwapKitError("wallet_okx_chain_not_supported", { chain: Chain.Cardano, message: "Mainnet only" });
        }

        return getCip30Toolbox(api, await api.getChangeAddress());
      })
      .with(Chain.Sui, () => getOkxSuiWallet())
      .with(Chain.Ton, () => getOkxTonWallet())
      .with(Chain.Cosmos, async () => {
        if (!(window.okxwallet && "keplr" in window.okxwallet)) {
          throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Cosmos });
        }
        const { keplr: wallet } = window.okxwallet;

        await wallet.enable(getChainConfig(chain).chainId);
        const offlineSigner = wallet.getOfflineSignerOnlyAmino(getChainConfig(chain).chainId);
        const accounts = await offlineSigner.getAccounts();

        if (!(accounts && Array.isArray(accounts)) || accounts.length === 0) {
          throw new SwapKitError("wallet_okx_no_accounts", {
            chain: Chain.Cosmos,
            message: "No Cosmos accounts returned from OKX Wallet",
          });
        }

        const { getCosmosToolbox } = await import("@swapkit/toolboxes/cosmos");
        const [{ address }] = accounts;
        const toolbox = await getCosmosToolbox(Chain.Cosmos, { signer: offlineSigner });

        return { ...toolbox, address, transfer: cosmosTransfer(address) };
      })
      // INFO: OK wallet near is broken
      // .with(Chain.Near, async () => {
      //   if (!(window.okxwallet && "near" in window.okxwallet)) {
      //     throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Near });
      //   }

      //   const { createNearSignerFromProvider } = await import("../helpers/near");
      //   const { getNearToolbox } = await import("@swapkit/toolboxes/near");

      //   const provider = window.okxwallet.near;
      //   const signer = await createNearSignerFromProvider(provider, "OKX");
      //   const accountId = await signer.getAddress();
      //   const toolbox = await getNearToolbox({ signer });

      //   return { ...toolbox, address: accountId } as NearToolbox & { address: string };
      // })
      .with(Chain.Tron, async () => {
        if (!(window.okxwallet && "tronLink" in window.okxwallet)) {
          throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Tron });
        }

        const { getTronToolbox } = await import("@swapkit/toolboxes/tron");

        const tronLink = window.okxwallet.tronLink;

        const accounts = await (tronLink as { request: (args: { method: string }) => Promise<string[]> }).request({
          method: "tron_requestAccounts",
        });
        if (!accounts || accounts.length === 0) {
          throw new SwapKitError("wallet_okx_no_accounts", { chain: Chain.Tron });
        }

        const address = (tronLink as { tronWeb: { defaultAddress: { base58: string } } }).tronWeb.defaultAddress.base58;

        const { trx } = tronLink.tronWeb;
        const signVerifiedMessage = createTronMessageSigner({
          address,
          signMessageV2: trx.signMessageV2?.bind(trx),
          wallet: WalletOption.OKX,
        });
        // OKX puts the length in characters instead of bytes in the TIP-191 prefix, so only ASCII verifies.
        const signMessage =
          signVerifiedMessage &&
          (async (message: string) => {
            if (new TextEncoder().encode(message).length !== message.length) {
              throw new SwapKitError("core_wallet_sign_message_not_supported", {
                chain: Chain.Tron,
                message: "OKX Wallet can only sign Tron messages made of ASCII characters",
                wallet: WalletOption.OKX,
              });
            }
            return await signVerifiedMessage(message);
          });

        const signer: TronSigner = {
          getAddress: async () => address,
          signMessage,
          signTransaction: async (transaction: TronTransaction) => {
            return (await (
              tronLink as { tronWeb: { trx: { sign: (tx: TronTransaction) => Promise<TronTransaction> } } }
            ).tronWeb.trx.sign(transaction)) as TronSignedTransaction;
          },
        };

        const toolbox = getTronToolbox({ signer });

        return { ...toolbox, address, signing: { message: !!signMessage } };
      })
      .with(Chain.Aptos, async () => {
        if (!(window.okxwallet && "aptos" in window.okxwallet)) {
          throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Aptos });
        }

        const { createAptosExtensionTransfer, getAptosToolbox, validateAptosAddress } = await import(
          "@swapkit/toolboxes/aptos"
        );
        const aptosProvider = window.okxwallet.aptos as import("@swapkit/toolboxes/aptos").AptosExtensionProvider;

        const { address } = await aptosProvider.connect();
        if (!validateAptosAddress(address)) throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Aptos });

        const toolbox = getAptosToolbox();

        return { ...toolbox, address, transfer: createAptosExtensionTransfer({ provider: aptosProvider }) };
      })
      .otherwise(() => {
        throw new SwapKitError("wallet_okx_chain_not_supported", { chain });
      })
  );
}
