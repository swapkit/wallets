import { base64 } from "@scure/base";
import { Chain, SwapKitError, WalletOption } from "@swapkit/helpers";
import type { SuiWallet } from "@swapkit/toolboxes/sui";
import { createSuiMessageSigner } from "../helpers/messageSigning";

const SUI_MAINNET = "sui:mainnet";

type SuiAccount = { address: string; chains: readonly string[] };
type SuiSignInput = { account: SuiAccount; chain: string; transaction: unknown };
type OkxSuiFeatures = {
  "standard:connect"?: { connect: () => Promise<{ accounts: readonly SuiAccount[] }> };
  "sui:signTransaction"?: { signTransaction: (input: SuiSignInput) => Promise<{ bytes: string; signature: string }> };
  "sui:signPersonalMessage"?: {
    signPersonalMessage: (input: { account: SuiAccount; message: Uint8Array }) => Promise<{ signature: string }>;
  };
};

export async function getOkxSuiWallet(): Promise<SuiWallet & { address: string; signing: { message: boolean } }> {
  const { getWallets } = await import("@wallet-standard/app");
  const wallet = getWallets()
    .get()
    .find(({ chains, name }) => name === "OKX Wallet" && chains.includes(SUI_MAINNET));
  const features = wallet?.features as OkxSuiFeatures | undefined;
  const connect = features?.["standard:connect"];
  const signFeature = features?.["sui:signTransaction"];

  if (!(connect && signFeature)) {
    throw new SwapKitError("wallet_okx_not_found", { chain: Chain.Sui });
  }

  const { accounts } = await connect.connect();
  const account = accounts.find(({ chains }) => chains.includes(SUI_MAINNET));

  if (!account) {
    throw new SwapKitError("wallet_okx_chain_not_supported", { chain: Chain.Sui, message: "Mainnet only" });
  }

  const signTransaction = async (txBytes: Uint8Array) => {
    const serialized = base64.encode(txBytes);
    const transaction = { serialize: () => serialized, toJSON: () => Promise.resolve(serialized) };
    const signed = await signFeature.signTransaction({ account, chain: SUI_MAINNET, transaction });

    if (signed.bytes !== serialized) {
      throw new SwapKitError("toolbox_sui_signing_error", {
        chain: Chain.Sui,
        message: "Wallet modified the transaction",
      });
    }

    return signed;
  };

  const { getSuiToolbox } = await import("@swapkit/toolboxes/sui");
  const signer = { getAddress: () => account.address, signTransaction, toSuiAddress: () => account.address };

  const personalMessageFeature = features?.["sui:signPersonalMessage"];
  const signMessage = createSuiMessageSigner({
    address: account.address,
    sign: personalMessageFeature && ((message) => personalMessageFeature.signPersonalMessage({ account, message })),
    wallet: WalletOption.OKX,
  });

  return { ...getSuiToolbox({ signer }), address: account.address, signing: { message: !!signMessage }, signMessage };
}
