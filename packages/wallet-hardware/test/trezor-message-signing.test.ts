import { describe, expect, it, mock } from "bun:test";
import { Chain, type DerivationPathArray, UTXOScriptType } from "@swapkit/helpers";
import { getUtxoToolbox, stripPrefix, verifyBitcoinSignedMessage } from "@swapkit/toolboxes/utxo";

const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const OTHER_PHRASE = "legal winner thank year wave sausage worth useful legal winner thank yellow";
const MESSAGE = '{"action":"cancel_and_withdraw","payload":{"orderId":"Zażółć"}}';

type Keystore = { getAddress: () => Promise<string>; signMessage?: (message: string) => Promise<string> };
let trezorAnswer: { address?: Keystore; errorCode?: string; signer?: Keystore } = {};

mock.module("@trezor/connect-web", () => ({
  default: {
    dispose: mock(() => Promise.resolve(undefined)),
    init: mock(() => Promise.resolve(undefined)),
    signMessage: mock(async ({ message }: { message: string }) => {
      if (trezorAnswer.errorCode) return { error: { code: trezorAnswer.errorCode, message: "" }, success: false };
      return {
        payload: {
          address: await trezorAnswer.address?.getAddress(),
          signature: await trezorAnswer.signer?.signMessage?.(message),
        },
        success: true,
      };
    }),
  },
}));

const { trezorWallet } = await import("../src/trezor");

type ConnectedWallet = { signing?: Record<string, boolean>; signMessage?: (message: string) => Promise<string> };

async function connect(chain: Chain, path: number[], phrase: string, scriptType: UTXOScriptType) {
  const keystore = (await getUtxoToolbox(chain as typeof Chain.Bitcoin, { phrase, scriptType })) as Keystore;
  const address = stripPrefix(await keystore.getAddress());
  const addChain = mock(() => undefined);
  const connectWallet = trezorWallet.connectTrezor.connectWallet({ addChain: addChain as never });

  await connectWallet([chain], path as unknown as DerivationPathArray, { address });

  return { address, keystore, wallet: addChain.mock.calls[0]?.[0] as unknown as ConnectedWallet };
}

describe("trezor message signing", () => {
  it.each([
    [Chain.Bitcoin, [84, 0, 0, 0, 0], UTXOScriptType.P2WPKH],
    [Chain.Litecoin, [84, 2, 0, 0, 0], UTXOScriptType.P2WPKH],
    [Chain.Dogecoin, [44, 3, 0, 0, 0], UTXOScriptType.P2PKH],
    [Chain.BitcoinCash, [44, 145, 0, 0, 0], UTXOScriptType.P2PKH],
    [Chain.Zcash, [44, 133, 0, 0, 0], UTXOScriptType.P2PKH],
  ] as const)("returns a %s signature that proves the address", async (chain, path, scriptType) => {
    const { address, keystore, wallet } = await connect(chain, [...path], PHRASE, scriptType);
    trezorAnswer = { address: keystore, signer: keystore };

    const signature = (await wallet.signMessage?.(MESSAGE)) ?? "";

    expect(wallet.signing).toEqual({ direct: true, message: true });
    expect(verifyBitcoinSignedMessage({ address, chain, message: MESSAGE, signature })).toBe(true);
  });

  it.each([
    ["a signature from another key", "address"],
    ["an answer for another address", "signer"],
  ] as const)("refuses %s", async (_, connectedKeyAnswers) => {
    const { keystore, wallet } = await connect(Chain.Bitcoin, [84, 0, 0, 0, 0], PHRASE, UTXOScriptType.P2WPKH);
    const otherKeystore = await getUtxoToolbox(Chain.Bitcoin, {
      phrase: OTHER_PHRASE,
      scriptType: UTXOScriptType.P2WPKH,
    });
    trezorAnswer = { address: otherKeystore, signer: otherKeystore, [connectedKeyAnswers]: keystore };

    await expect(wallet.signMessage?.(MESSAGE) ?? Promise.resolve()).rejects.toThrow(
      "toolbox_utxo_message_signing_failed",
    );
  });

  it.each([
    ["Failure_ActionCancelled", "core_transaction_user_rejected"],
    ["Device_Disconnected", "toolbox_utxo_message_signing_failed"],
  ])("reports %s as %s", async (errorCode, errorKey) => {
    const { wallet } = await connect(Chain.Bitcoin, [84, 0, 0, 0, 0], PHRASE, UTXOScriptType.P2WPKH);
    trezorAnswer = { errorCode };

    await expect(wallet.signMessage?.(MESSAGE) ?? Promise.resolve()).rejects.toThrow(errorKey);
  });

  it("offers no message signing on a Zcash script address", async () => {
    const addChain = mock(() => undefined);
    const connectWallet = trezorWallet.connectTrezor.connectWallet({ addChain: addChain as never });
    const path = [44, 133, 0, 0, 0] as unknown as DerivationPathArray;

    await connectWallet([Chain.Zcash], path, { address: "t3Vz22vK5z2LcKEdg16Yv4FFneEL1zg9ojd" });

    const wallet = addChain.mock.calls[0]?.[0] as unknown as ConnectedWallet;
    expect(wallet.signMessage).toBeUndefined();
    expect(wallet.signing).toEqual({ direct: true, message: false });
  });

  it("offers no message signing on a Taproot account", async () => {
    const { wallet } = await connect(Chain.Bitcoin, [86, 0, 0, 0, 0], PHRASE, UTXOScriptType.P2TR);

    expect(wallet.signMessage).toBeUndefined();
    expect(wallet.signing).toEqual({ direct: true, message: false });
  });
});
