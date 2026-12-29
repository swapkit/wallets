// @ts-nocheck - Test file with intentional mocking of browser globals
import { afterEach, describe, expect, test } from "bun:test";
import { base58 } from "@scure/base";
import { Chain } from "@swapkit/helpers";
import { getSolanaToolbox, verifySolanaSignedMessage } from "@swapkit/toolboxes/solana";
import { getTronToolbox, verifyTronSignedMessage } from "@swapkit/toolboxes/tron";

import { trustwalletWallet } from "../index";

const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const OTHER_PHRASE = "legal winner thank year wave sausage worth useful legal winner thank yellow";
const MESSAGE = "Señal ✓\nline two";

afterEach(() => {
  globalThis.window = undefined;
});

async function connectTrust({
  canSign = true,
  signerPhrase = PHRASE,
}: {
  canSign?: boolean;
  signerPhrase?: string;
} = {}) {
  const solanaAddress = await getSolanaToolbox({ phrase: PHRASE }).getAddress();
  const solanaSigner = getSolanaToolbox({ phrase: signerPhrase });
  const tronAddress = await getTronToolbox({ phrase: PHRASE }).getAddress();
  const tronSigner = getTronToolbox({ phrase: signerPhrase });

  const tronWeb = { defaultAddress: { base58: tronAddress }, trx: {} };

  globalThis.window = {
    trustwallet: {
      solana: {
        connect: async () => ({ publicKey: solanaAddress }),
        publicKey: null,
        ...(canSign && {
          signMessage: async (bytes: Uint8Array) => ({
            signature: base58.decode(await solanaSigner.signMessage(new TextDecoder().decode(bytes))),
          }),
        }),
      },
      tronLink: {
        // Like the extension, which only adds its signer once the site is approved
        request: () => {
          if (canSign) tronWeb.trx.signMessageV2 = (message: string) => tronSigner.signMessage(message);
          return Promise.resolve({ code: 200 });
        },
        tronWeb,
      },
    },
  };

  const added = {};
  await trustwalletWallet.connectTrustWallet.connectWallet({ addChain: (wallet) => (added[wallet.chain] = wallet) })([
    Chain.Solana,
    Chain.Tron,
  ]);
  return { solana: added[Chain.Solana], tron: added[Chain.Tron] };
}

describe("Trust Wallet message signing", () => {
  test("returns signatures that prove the connected addresses", async () => {
    const { solana, tron } = await connectTrust();
    const solanaSignature = await solana.signMessage(MESSAGE);
    const tronSignature = await tron.signMessage(MESSAGE);

    expect([solana.signing.message, tron.signing.message]).toEqual([true, true]);
    expect(verifySolanaSignedMessage({ address: solana.address, message: MESSAGE, signature: solanaSignature })).toBe(
      true,
    );
    expect(verifyTronSignedMessage({ address: tron.address, message: MESSAGE, signature: tronSignature })).toBe(true);
  });

  test("refuses signatures from another account", async () => {
    const { solana, tron } = await connectTrust({ signerPhrase: OTHER_PHRASE });

    await expect(solana.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
    await expect(tron.signMessage(MESSAGE)).rejects.toThrow("core_wallet_sign_message_not_supported");
  });

  test("connects without message signing when Trust Wallet does not inject it", async () => {
    const { solana, tron } = await connectTrust({ canSign: false });

    expect([solana.signing.message, tron.signing.message]).toEqual([false, false]);
    expect([solana.signMessage, tron.signMessage]).toEqual([undefined, undefined]);
  });
});
