import { createHmac, createPrivateKey, createPublicKey, pbkdf2Sync } from "node:crypto";
import { loadSeedPhrase } from "./seed";

// Checks signatures outside the widget with the SDK verifiers, against the address derived from the test seed
export async function solanaAddressFromSeed() {
  const { getSolanaToolbox } = await import("@swapkit/toolboxes/solana");
  return getSolanaToolbox({ phrase: await loadSeedPhrase() }).getAddress();
}

export async function verifySolana(params: { address: string; message: string; signature: string }) {
  const { verifySolanaSignedMessage } = await import("@swapkit/toolboxes/solana");
  return verifySolanaSignedMessage(params);
}

export async function suiAddressFromSeed() {
  const { getSuiToolbox } = await import("@swapkit/toolboxes/sui");
  return getSuiToolbox({ phrase: await loadSeedPhrase() }).getAddress();
}

type Verifier = (params: { address: string; message: string; signature: string }) => Promise<boolean>;

export async function verifySui(params: Parameters<Verifier>[0]) {
  // Not in the published SDK yet (see README): typed by hand so this file still compiles without it
  const { verifySuiSignedMessage } = (await import("@swapkit/toolboxes/sui")) as unknown as {
    verifySuiSignedMessage: Verifier;
  };
  return verifySuiSignedMessage(params);
}

// BIP39 extension wallets derive TON keys at m/44'/607'/0' (SLIP-10), unlike the SDK keystore's TON-native mnemonic
export async function tonPublicKeyFromSeed() {
  return tonPublicKey(await loadSeedPhrase());
}

export function tonPublicKey(phrase: string) {
  let node = createHmac("sha512", "ed25519 seed")
    .update(pbkdf2Sync(phrase.normalize("NFKD"), "mnemonic", 2048, 64, "sha512"))
    .digest();
  for (const index of [44, 607, 0]) {
    const data = Buffer.alloc(37);
    node.copy(data, 1, 0, 32);
    data.writeUInt32BE((index | 0x80000000) >>> 0, 33);
    node = createHmac("sha512", node.subarray(32)).update(data).digest();
  }
  const pkcs8 = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), node.subarray(0, 32)]);
  const spki = createPublicKey(createPrivateKey({ format: "der", key: pkcs8, type: "pkcs8" })).export({
    format: "der",
    type: "spki",
  });
  return new Uint8Array(spki.subarray(-32));
}

type TonParams = { address: string; domain: string; message: string; signature: string; timestamp: number };

// Without a public key the SDK reads it from the wallet contract, which an unused (undeployed) wallet does not have
export async function verifyTon(params: TonParams & { publicKey?: Uint8Array }) {
  const { verifyTonSignedData } = (await import("@swapkit/toolboxes/ton")) as unknown as {
    verifyTonSignedData: (params: TonParams & { publicKey?: Uint8Array }) => Promise<boolean>;
  };
  return verifyTonSignedData(params);
}
