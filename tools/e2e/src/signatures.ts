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
