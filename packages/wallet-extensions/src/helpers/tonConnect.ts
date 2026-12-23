import {
  AssetValue,
  Chain,
  type GenericTransferParams,
  SKConfig,
  SwapKitError,
  type WalletOption,
} from "@swapkit/helpers";
import type { TONTransactionInput } from "@swapkit/toolboxes/ton";
import type { TonConnectBridge } from "../types";
import { createTonMessageSigner } from "./messageSigning";

const TON_MAINNET = "-239";
const SUPPORTED_SEND_MODE = 3;
const VALID_SECONDS = 300;
// TON Connect reports a declined approval with this code; manifest and request problems use others
const TON_CONNECT_USER_REJECTS_ERROR = 300;

type TonConnectWalletParams = {
  bridge: TonConnectBridge;
  wallet: WalletOption;
  noAccountError: () => SwapKitError;
  mainnetOnlyError: () => SwapKitError;
};

// TON Connect needs the integrator's manifest, so without one TON is not offered even when the wallet injects a bridge
export function canConnectTon(bridge: TonConnectBridge | undefined): bridge is TonConnectBridge {
  return !!bridge && !!SKConfig.get("integrations").tonConnect?.manifestUrl;
}

export async function getTonConnectWallet({
  bridge,
  wallet,
  noAccountError,
  mainnetOnlyError,
}: TonConnectWalletParams) {
  const { address: rawAddress, walletStateInit } = await connect({ bridge, mainnetOnlyError, noAccountError, wallet });
  const { Address, Cell } = await import("@ton/core");
  const address = Address.parse(rawAddress).toString({ bounceable: false, urlSafe: true });

  const { getTONToolbox } = await import("@swapkit/toolboxes/ton");
  const toolbox = getTONToolbox();

  async function signAndBroadcastTransaction(transaction: TONTransactionInput) {
    const messages = Array.isArray(transaction) ? transaction : transaction.messages;
    const sendMode = Array.isArray(transaction) ? transaction[0]?.sendMode : transaction.sendMode;

    if (!messages.length) throw new SwapKitError("wallet_missing_params", { param: "messages", wallet });

    if (sendMode !== undefined && sendMode !== SUPPORTED_SEND_MODE) {
      throw new SwapKitError({
        errorKey: "core_swap_invalid_params",
        info: { reason: `${wallet} does not support this TON send mode`, sendMode },
      });
    }

    // TON Connect wallets reject raw `0:` addresses, so destinations are sent in user-friendly form
    const payload = {
      from: rawAddress,
      messages: messages.map(({ address: destination, amount, payload, stateInit }) => ({
        address: Address.isFriendly(destination)
          ? destination
          : Address.parse(destination).toString({ bounceable: true, urlSafe: true }),
        amount,
        payload,
        stateInit,
      })),
      network: TON_MAINNET,
      valid_until: Math.floor(Date.now() / 1000) + VALID_SECONDS,
    };

    const response = await bridge.send({
      id: Date.now().toString(),
      method: "sendTransaction",
      params: [JSON.stringify(payload)],
    });

    if (!response.result) {
      throw new SwapKitError("core_transaction_failed", { error: response.error });
    }

    return Cell.fromBase64(response.result).hash().toString("hex");
  }

  async function transfer({ assetValue, recipient, memo, sweep }: GenericTransferParams) {
    if (sweep && assetValue.isGasAsset) {
      throw new SwapKitError({
        errorKey: "core_swap_invalid_params",
        info: { reason: `${wallet} does not support sweeping the TON balance` },
      });
    }

    const transaction = await toolbox.createTransaction({ assetValue, memo, recipient, sender: address, sweep });
    return signAndBroadcastTransaction(transaction);
  }

  // Same budget as TON Connect: the signerless toolbox underestimates jetton fees
  function estimateTransactionFee({ assetValue }: GenericTransferParams) {
    return Promise.resolve(AssetValue.from({ chain: Chain.Ton, value: assetValue.isGasAsset ? "0.01" : "0.06" }));
  }

  const signMessage = createTonMessageSigner({
    address,
    signData: getSignData({ bridge, from: rawAddress, wallet }),
    wallet,
    walletStateInit,
  });

  return {
    ...toolbox,
    address,
    estimateTransactionFee,
    getAddress: () => address,
    getBalance: () => toolbox.getBalance(address),
    signAndBroadcastTransaction,
    signing: { message: !!signMessage },
    signMessage,
    transfer,
  };
}

// Only wallets advertising text signData get it: Bitget and OKX bridges answer sendTransaction alone.
function getSignData({ bridge, from, wallet }: { bridge: TonConnectBridge; from: string; wallet: WalletOption }) {
  const supportsText = bridge.deviceInfo?.features?.some(
    (feature) => typeof feature === "object" && feature.name === "SignData" && feature.types?.includes("text"),
  );
  if (!supportsText) return undefined;

  return async (text: string) => {
    const response = await bridge.send<Record<string, unknown>>({
      id: Date.now().toString(),
      method: "signData",
      params: [JSON.stringify({ from, network: TON_MAINNET, text, type: "text" })],
    });

    if (response.error?.code === TON_CONNECT_USER_REJECTS_ERROR) {
      throw new SwapKitError("core_transaction_user_rejected", { chain: Chain.Ton, error: response.error, wallet });
    }
    if (!response.result) {
      throw new SwapKitError("core_wallet_sign_message_not_supported", {
        chain: Chain.Ton,
        error: response.error,
        wallet,
      });
    }

    return response.result;
  };
}

async function connect({ bridge, wallet, noAccountError, mainnetOnlyError }: TonConnectWalletParams) {
  const restored = await bridge.restoreConnection().catch(() => undefined);
  const event = restored?.event === "connect" ? restored : await requestConnection(bridge, wallet);

  if (event.event !== "connect") {
    const info = { code: event.payload.code, message: event.payload.message, wallet };
    const errorKey =
      event.payload.code === TON_CONNECT_USER_REJECTS_ERROR
        ? "wallet_connection_rejected_by_user"
        : "core_wallet_connection_failed";
    throw new SwapKitError({ errorKey, info });
  }

  const account = event.payload.items.find((item) => item.name === "ton_addr");
  if (!account?.address) throw noAccountError();
  if (account.network !== TON_MAINNET) throw mainnetOnlyError();

  return { address: account.address, walletStateInit: account.walletStateInit };
}

function requestConnection(bridge: TonConnectBridge, wallet: string) {
  const manifestUrl = SKConfig.get("integrations").tonConnect?.manifestUrl;
  if (!manifestUrl) {
    throw new SwapKitError("wallet_missing_params", { param: "manifestUrl", wallet });
  }

  return bridge.connect(2, { items: [{ name: "ton_addr" }], manifestUrl });
}
