import { createHmac, createPrivateKey, createPublicKey, pbkdf2Sync } from "node:crypto";
import type { Page } from "@playwright/test";
import { encodeBase58 } from "ethers";
import { loadSeedPhrase } from "./seed";

// The keystore reads the seed as a TON-native mnemonic, not as BIP39
async function tonKeystorePublicKey() {
  const entropy = createHmac("sha512", await loadSeedPhrase()).digest();
  const seed = pbkdf2Sync(entropy, "TON default seed", 100_000, 64, "sha512").subarray(0, 32);
  const pkcs8 = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), seed]);
  const key = createPublicKey(createPrivateKey({ format: "der", key: pkcs8, type: "pkcs8" }));
  return key.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
}

type RpcCall = { id?: unknown; method?: string; params?: Record<string, unknown> };

async function answerRpc(page: Page, answer: (call: RpcCall) => unknown) {
  await page.route(/^https:/, (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.fallback();
    let call: RpcCall;
    try {
      call = request.postDataJSON() ?? {};
    } catch {
      return route.fallback();
    }
    const result = answer(call);
    return result ? route.fulfill({ json: { id: call.id, jsonrpc: "2.0", ok: true, result } }) : route.fallback();
  });
}

// TON and NEAR keep a wallet's key on chain only after its first transaction, and Verify reads it from there.
// These answer that one lookup as if the test wallet had been used; everything else still reaches the network.
export async function answerTonKeyLookup(page: Page) {
  const publicKey = await tonKeystorePublicKey();
  await answerRpc(
    page,
    ({ method, params }) =>
      method === "runGetMethod" &&
      params?.method === "get_public_key" && { exit_code: 0, gas_used: 1, stack: [["num", `0x${publicKey}`]] },
  );
}

// A NEAR account that was never named is the hex of its own public key, so only that key is given access
export async function answerNearKeyLookup(page: Page) {
  await answerRpc(page, ({ params }) => {
    if (params?.request_type !== "view_access_key" || !/^[0-9a-f]{64}$/.test(String(params.account_id))) return;
    if (params.public_key !== `ed25519:${encodeBase58(`0x${params.account_id}`)}`) return;
    return { block_hash: "11111111111111111111111111111111", block_height: 1, nonce: 1, permission: "FullAccess" };
  });
}
