// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { base58 } from "@scure/base";
import { Chain } from "@swapkit/helpers";
import { getSolanaToolbox, verifySolanaSignedMessage } from "@swapkit/toolboxes/solana";

import { phantomWallet } from "../index";

const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const OTHER_PHRASE = "legal winner thank year wave sausage worth useful legal winner thank yellow";
const MESSAGE = '{"action":"cancel_and_withdraw","payload":{"orderId":"near-ü"}}';

afterEach(() => {
  globalThis.window = undefined;
});

async function connectPhantom({ signerPhrase }: { signerPhrase: string }) {
  const address = await getSolanaToolbox({ phrase: PHRASE }).getAddress();
  const signer = getSolanaToolbox({ phrase: signerPhrase });

  globalThis.window = {
    phantom: {
      solana: {
        connect: async () => ({ publicKey: { toString: () => address } }),
        isPhantom: true,
        signMessage: async (bytes: Uint8Array, display: string) => {
          expect(display).toBe("utf8");
          return { signature: base58.decode(await signer.signMessage(new TextDecoder().decode(bytes))) };
        },
      },
    },
  };

  const added = [];
  await phantomWallet.connectPhantom.connectWallet({ addChain: (wallet) => added.push(wallet) })([Chain.Solana]);
  return added[0];
}

describe("Phantom message signing", () => {
  test("returns a signature that proves the connected address", async () => {
    const wallet = await connectPhantom({ signerPhrase: PHRASE });
    const signature = await wallet.signMessage(MESSAGE);

    expect(wallet.signing.message).toBe(true);
    expect(verifySolanaSignedMessage({ address: wallet.address, message: MESSAGE, signature })).toBe(true);
  });

  test("refuses a signature from another account", async () => {
    const wallet = await connectPhantom({ signerPhrase: OTHER_PHRASE });

    await expect(wallet.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
  });
});
