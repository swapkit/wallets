// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import { getTronToolbox, verifyTronSignedMessage } from "@swapkit/toolboxes/tron";

import { tronlinkWallet } from "../index";

const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const OTHER_PHRASE = "legal winner thank year wave sausage worth useful legal winner thank yellow";
const MESSAGE = '{"action":"cancel_and_withdraw","payload":{"orderId":"near-ü"}}';

afterEach(() => {
  globalThis.window = undefined;
});

async function connectTronLink({ signerPhrase }: { signerPhrase: string }) {
  const account = getTronToolbox({ phrase: PHRASE });
  const signer = getTronToolbox({ phrase: signerPhrase });
  const base58 = await account.getAddress();

  globalThis.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    tronLink: {
      ready: true,
      tronWeb: {
        defaultAddress: { base58 },
        fullNode: { host: "https://api.trongrid.io" },
        trx: { sign: async (tx) => tx, signMessageV2: (message: string) => signer.signMessage(message) },
      },
    },
  };

  const added = [];
  await tronlinkWallet.connectTronLink.connectWallet({ addChain: (wallet) => added.push(wallet) })([Chain.Tron]);
  return added[0];
}

describe("TronLink message signing", () => {
  test("returns a signature that proves the connected address", async () => {
    const wallet = await connectTronLink({ signerPhrase: PHRASE });
    const signature = await wallet.signMessage(MESSAGE);

    expect(wallet.signing.message).toBe(true);
    expect(verifyTronSignedMessage({ address: wallet.address, message: MESSAGE, signature })).toBe(true);
  });

  test("refuses a signature from another account", async () => {
    const wallet = await connectTronLink({ signerPhrase: OTHER_PHRASE });

    await expect(wallet.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
  });
});
