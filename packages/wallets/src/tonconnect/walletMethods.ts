import { Chain, SKConfig, SwapKitError, type TONMessageSignature } from "@swapkit/helpers";
import type { TONTransactionInput } from "@swapkit/toolboxes/ton";
// Type-only: @tonconnect/ui's module init requires localStorage/DOM, so every
// value import from it must stay behind a dynamic import (SSR/node consumers
// and the bun test runner crash on an eager load).
import type { Account, CHAIN, TonConnectUI } from "@tonconnect/ui";
import type { TonConnectConfig } from "./types";

const DEFAULT_VALID_SECONDS = 300;
// TON Connect cannot carry a send mode: the wallet signs with PAY_GAS_SEPARATELY + IGNORE_ERRORS.
const SUPPORTED_SEND_MODE = 3;
// CHAIN.MAINNET from @tonconnect/protocol; inlined so this module never loads
// @tonconnect/ui at evaluation time.
const TON_MAINNET = "-239" as CHAIN.MAINNET;

let sharedInstance: TonConnectUI | undefined;

export function resolveManifestUrl(config: TonConnectConfig = {}) {
  return config.manifestUrl || SKConfig.get("integrations").tonConnect?.manifestUrl;
}

export async function getTonConnectInstance(config: TonConnectConfig = {}): Promise<TonConnectUI> {
  if (config.instance) {
    // Remember injected instances (e.g. from @tonconnect/ui-react) so later
    // config-less calls reuse them instead of demanding a manifestUrl.
    sharedInstance = config.instance;
    return config.instance;
  }
  if (sharedInstance) return sharedInstance;

  const manifestUrl = resolveManifestUrl(config);
  if (!manifestUrl) {
    throw new SwapKitError("wallet_missing_params", { param: "manifestUrl", wallet: "TON Connect" });
  }

  const { TonConnectUI } = await import("@tonconnect/ui");
  const tonConnectUI = new TonConnectUI({ manifestUrl, ...config.uiOptions });

  try {
    // Abort connections coming from a non-mainnet wallet early. Only possible
    // before a connection is established, hence the try/catch around restore races.
    tonConnectUI.setConnectionNetwork(TON_MAINNET);
  } catch {
    // A session was already restored — the network is validated in connectTonConnect instead.
  }

  sharedInstance = tonConnectUI;
  return tonConnectUI;
}

export async function connectTonConnect(tonConnectUI: TonConnectUI): Promise<string> {
  await tonConnectUI.connectionRestored;

  const account =
    tonConnectUI.connected && tonConnectUI.account
      ? tonConnectUI.account
      : await new Promise<Account>((resolve, reject) => {
          const unsubscribeModal = tonConnectUI.onModalStateChange((state) => {
            if (state.status === "closed" && state.closeReason === "action-cancelled") {
              cleanup();
              reject(new SwapKitError("wallet_connection_rejected_by_user", { wallet: "TON Connect" }));
            }
          });

          const unsubscribeStatus = tonConnectUI.onStatusChange(
            (wallet) => {
              if (wallet) {
                cleanup();
                resolve(wallet.account);
              }
            },
            (error) => {
              cleanup();
              reject(new SwapKitError("core_wallet_connection_failed", { error, wallet: "TON Connect" }));
            },
          );

          function cleanup() {
            unsubscribeStatus();
            unsubscribeModal();
          }

          tonConnectUI.openModal().catch((error) => {
            cleanup();
            reject(new SwapKitError("core_wallet_connection_failed", { error, wallet: "TON Connect" }));
          });
        });

  if (account.chain !== TON_MAINNET) {
    await tonConnectUI.disconnect().catch(() => undefined);
    throw new SwapKitError("wallet_chain_not_supported", { chain: account.chain, wallet: "TON Connect" });
  }

  // TON Connect exposes the address in raw `<workchain>:<hex>` form;
  // convert to the user-friendly non-bounceable base64url form (UQ…) —
  // wallet (account) addresses are non-bounceable by TEP-2 convention.
  const { Address } = await import("@ton/core");
  return Address.parse(account.address).toString({ bounceable: false, urlSafe: true });
}

// TON Connect wallets reject raw `0:<hex>` destinations — normalize to TEP-2 friendly form.
// The bounce flag travels inside the friendly address, so the conversion must preserve the
// TON toolbox's convention (raw-form destinations default to bounceable=true, refunding
// failed contract sends). @tonconnect/sdk's toUserFriendlyAddress can only emit the
// non-bounceable form and must not be used here; already-friendly addresses keep the
// caller's explicit flag untouched.
export function toFriendlyDestination(address: string, AddressCtor: typeof import("@ton/core").Address) {
  return AddressCtor.isFriendly(address)
    ? address
    : AddressCtor.parse(address).toString({ bounceable: true, urlSafe: true });
}

export async function sendTonConnectTransaction({
  tonConnectUI,
  transaction,
  validSeconds = DEFAULT_VALID_SECONDS,
}: {
  tonConnectUI: TonConnectUI;
  transaction: TONTransactionInput;
  validSeconds?: number;
}): Promise<string> {
  const messages = Array.isArray(transaction) ? transaction : transaction.messages;
  // The legacy bare-array shape carries sendMode per message (the toolbox reads
  // messages[0].sendMode the same way) — the send mode guard must see it too.
  const sendMode = Array.isArray(transaction) ? transaction[0]?.sendMode : transaction.sendMode;

  if (!messages.length) {
    throw new SwapKitError("wallet_missing_params", { param: "messages", wallet: "TON Connect" });
  }

  if (sendMode !== undefined && sendMode !== SUPPORTED_SEND_MODE) {
    throw new SwapKitError({
      errorKey: "core_swap_invalid_params",
      info: { reason: "TON Connect does not support this send mode", sendMode },
    });
  }

  if (!tonConnectUI.connected) {
    throw new SwapKitError("core_wallet_connection_not_found");
  }

  const { Address, Cell } = await import("@ton/core");

  const { boc } = await tonConnectUI.sendTransaction({
    messages: messages.map(({ address, amount, payload, stateInit }) => ({
      address: toFriendlyDestination(address, Address),
      amount,
      payload,
      stateInit,
    })),
    network: TON_MAINNET,
    validUntil: Math.floor(Date.now() / 1000) + validSeconds,
  });

  // Same hash the TON toolbox returns from broadcastTransaction:
  // the hash of the signed external message cell.
  return Cell.fromBase64(boc).hash().toString("hex");
}

export function canSignTonConnectText(tonConnectUI: TonConnectUI) {
  return !!tonConnectUI.wallet?.device.features.some(
    (feature) => typeof feature === "object" && feature.name === "SignData" && feature.types.includes("text"),
  );
}

// Data bits before the public key, by the size of each standard wallet's data: v1-v2, v3, v4 and v5
const TON_KEY_OFFSETS: Record<number, number> = { 288: 32, 320: 64, 321: 64, 322: 65 };

// The state init hashes to the wallet's address, so the key inside it is proven even before the wallet is deployed.
async function getTonStateInitPublicKey(address: string, walletStateInit?: string) {
  if (!walletStateInit) return undefined;
  const { Address, Cell, contractAddress, loadStateInit } = await import("@ton/core");

  try {
    const walletAddress = Address.parse(address);
    const { code, data } = loadStateInit(Cell.fromBase64(walletStateInit).asSlice());
    const offset = data && TON_KEY_OFFSETS[data.bits.length];
    if (!(offset && contractAddress(walletAddress.workChain, { code, data }).equals(walletAddress))) return undefined;
    return new Uint8Array(data.beginParse().skip(offset).loadBuffer(32));
  } catch {
    return undefined;
  }
}

// The domain and timestamp signed are the ones the wallet chose, so they are taken from its reply.
export async function signTonConnectText({
  address,
  message,
  tonConnectUI,
}: {
  address: string;
  message: string;
  tonConnectUI: TonConnectUI;
}): Promise<TONMessageSignature> {
  if (!tonConnectUI.connected) throw new SwapKitError("core_wallet_connection_not_found");

  const reply = await tonConnectUI
    .signData({ network: TON_MAINNET, text: message, type: "text" })
    .catch(async (error) => {
      const { UserRejectsError } = await import("@tonconnect/ui");
      if (!(error instanceof UserRejectsError)) throw error;
      throw new SwapKitError(
        { errorKey: "core_transaction_user_rejected", info: { chain: Chain.Ton, wallet: "TON Connect" } },
        error,
      );
    });

  const { Address } = await import("@ton/core");
  const { verifyTonSignedData } = await import("@swapkit/toolboxes/ton");
  const publicKey = await getTonStateInitPublicKey(address, tonConnectUI.account?.walletStateInit);
  const { domain, payload, signature, timestamp } = reply;
  const signer =
    Address.isRaw(reply.address) || Address.isFriendly(reply.address) ? Address.parse(reply.address) : undefined;

  if (
    !(
      signer?.equals(Address.parse(address)) &&
      payload.type === "text" &&
      payload.text === message &&
      (await verifyTonSignedData({ address, domain, message, publicKey, signature, timestamp }))
    )
  ) {
    throw new SwapKitError("core_wallet_sign_message_not_supported", {
      address,
      chain: Chain.Ton,
      message: "The wallet returned a signature that does not match the connected address",
      wallet: "TON Connect",
    });
  }

  return { address: signer.toRawString(), domain, payload: { text: message, type: "text" }, signature, timestamp };
}
