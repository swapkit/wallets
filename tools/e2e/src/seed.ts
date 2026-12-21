import { decryptFromKeystore, encryptToKeyStore } from "@swapkit/wallet-keystore";

// E2E_SEED_PHRASE for local runs, or the encrypted keystore stored as CI secrets.
export async function loadSeedPhrase() {
  if (process.env.E2E_SEED_PHRASE) return process.env.E2E_SEED_PHRASE.trim();

  const { E2E_KEYSTORE_JSON, E2E_KEYSTORE_PASSWORD } = process.env;
  if (!(E2E_KEYSTORE_JSON && E2E_KEYSTORE_PASSWORD)) {
    throw new Error("Set E2E_SEED_PHRASE, or E2E_KEYSTORE_JSON and E2E_KEYSTORE_PASSWORD");
  }

  return (await decryptFromKeystore(JSON.parse(E2E_KEYSTORE_JSON), E2E_KEYSTORE_PASSWORD)).trim();
}

// The keystore wallet unlocks from a keystore file; a seed phrase is wrapped into one with a throwaway password.
export async function loadKeystore() {
  const { E2E_KEYSTORE_JSON, E2E_KEYSTORE_PASSWORD } = process.env;
  if (E2E_KEYSTORE_JSON && E2E_KEYSTORE_PASSWORD) return { json: E2E_KEYSTORE_JSON, password: E2E_KEYSTORE_PASSWORD };

  const password = crypto.randomUUID();
  return { json: JSON.stringify(await encryptToKeyStore(await loadSeedPhrase(), password)), password };
}
