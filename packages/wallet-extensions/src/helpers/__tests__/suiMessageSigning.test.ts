// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { base64 } from "@scure/base";
import { Chain, WalletOption } from "@swapkit/helpers";
import { getSuiToolbox, verifySuiSignedMessage } from "@swapkit/toolboxes/sui";
import { getWallets } from "@wallet-standard/app";

import { getWalletMethods as getBitgetWalletMethods } from "../../bitget/helpers";
import { getWalletMethods as getOkxWalletMethods } from "../../okx/helpers";
import { getWalletMethods as getOnekeyWalletMethods } from "../../onekey/helpers";
import { createSuiMessageSigner } from "../messageSigning";

const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const OTHER_PHRASE = "legal winner thank year wave sausage worth useful legal winner thank yellow";
const MESSAGE = '{"action":"cancel_and_withdraw","payload":{"orderId":"sui-ü"}}';

const keystore = getSuiToolbox({ phrase: PHRASE });
const otherKeystore = getSuiToolbox({ phrase: OTHER_PHRASE });

function keystoreSign(toolbox = keystore) {
  return async (bytes: Uint8Array) => ({
    bytes: base64.encode(bytes),
    signature: await toolbox.signMessage(new TextDecoder().decode(bytes)),
  });
}

describe("Sui message signer", () => {
  test("returns a keystore-compatible signature that proves the connected address", async () => {
    const address = await keystore.getAddress();
    const signMessage = createSuiMessageSigner({ address, sign: keystoreSign(), wallet: WalletOption.BITGET });

    const signature = await signMessage(MESSAGE);

    expect(signature).toBe(await keystore.signMessage(MESSAGE));
    expect(await verifySuiSignedMessage({ address, message: MESSAGE, signature })).toBe(true);
  });

  test("refuses a signature from another account or over another message", async () => {
    const address = await keystore.getAddress();
    const fromOtherAccount = createSuiMessageSigner({
      address,
      sign: keystoreSign(otherKeystore),
      wallet: WalletOption.OKX,
    });
    const overOtherMessage = createSuiMessageSigner({
      address,
      sign: async () => ({ signature: await keystore.signMessage(`${MESSAGE} `) }),
      wallet: WalletOption.OKX,
    });

    await expect(fromOtherAccount(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
    await expect(overOtherMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
  });

  test("passes a user rejection through and is absent without a wallet method", async () => {
    const rejection = Object.assign(new Error("User rejected"), { code: 4001 });
    const signMessage = createSuiMessageSigner({
      address: await keystore.getAddress(),
      sign: () => Promise.reject(rejection),
      wallet: WalletOption.ONEKEY,
    });

    await expect(signMessage(MESSAGE)).rejects.toBe(rejection);
    expect(createSuiMessageSigner({ address: "0x1", wallet: WalletOption.ONEKEY })).toBeUndefined();
  });
});

describe("extension wallets sign Sui messages", () => {
  const unregisterWallets = [];

  afterEach(() => {
    globalThis.window = undefined;
    for (const unregister of unregisterWallets.splice(0)) unregister();
  });

  async function expectSignsWithRequest(wallet, requests, address) {
    expect(wallet.signing).toEqual({ message: true });
    const signature = await wallet.signMessage(MESSAGE);

    expect(await verifySuiSignedMessage({ address, message: MESSAGE, signature })).toBe(true);
    expect(requests).toEqual([
      { account: expect.objectContaining({ address }), message: new TextEncoder().encode(MESSAGE) },
    ]);
  }

  test("Bitget signs through suiWallet.signPersonalMessage and its JSON answer", async () => {
    const address = await keystore.getAddress();
    const requests = [];
    globalThis.window = {
      bitkeep: {
        suiWallet: {
          connect: async () => ({ accounts: [{ address }] }),
          signPersonalMessage: async (input) => {
            requests.push(input);
            const { bytes, signature } = await keystoreSign()(input.message);
            return JSON.stringify({ bytes, messageBytes: bytes, signature });
          },
          signTransaction: async () => ({}),
        },
      },
    };

    await expectSignsWithRequest(await getBitgetWalletMethods(Chain.Sui), requests, address);
  });

  test("OKX signs through the wallet standard sui:signPersonalMessage feature", async () => {
    const address = await keystore.getAddress();
    const requests = [];
    const features = {
      "standard:connect": { connect: async () => ({ accounts: [{ address, chains: ["sui:mainnet"] }] }) },
      "sui:signPersonalMessage": {
        signPersonalMessage: (input) => {
          requests.push(input);
          return keystoreSign()(input.message);
        },
      },
      "sui:signTransaction": { signTransaction: async () => ({}) },
    };
    unregisterWallets.push(
      getWallets().register({ accounts: [], chains: ["sui:mainnet"], features, name: "OKX Wallet" }),
    );

    await expectSignsWithRequest(await getOkxWalletMethods(Chain.Sui), requests, address);
  });

  test("OneKey signs through sui.signPersonalMessage", async () => {
    const address = await keystore.getAddress();
    const requests = [];
    globalThis.window = {
      $onekey: {
        sui: {
          getAccounts: async () => [{ address, publicKey: "" }],
          signPersonalMessage: (input) => {
            requests.push(input);
            return keystoreSign()(input.message);
          },
          signTransaction: async () => ({}),
        },
      },
    };

    await expectSignsWithRequest(await getOnekeyWalletMethods(Chain.Sui), requests, address);
  });

  test("a wallet without personal message signing does not offer it", async () => {
    globalThis.window = {
      $onekey: { sui: { getAccounts: async () => [{ address: `0x${"ab".repeat(32)}`, publicKey: "" }] } },
    };

    const wallet = await getOnekeyWalletMethods(Chain.Sui);

    expect(wallet.signing).toEqual({ message: false });
    expect(wallet.signMessage).toBeUndefined();
  });
});
