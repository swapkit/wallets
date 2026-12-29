import { expect, test } from "bun:test";
import { readChainUrls } from "../rpc";

const isChain = (chain: string) => ["AVAX", "BTC"].includes(chain);
const read = (env: Record<string, string>) => readChainUrls("E2E_RPC_", isChain, env);

test("reads one URL per chain and ignores the empty ones", () => {
  expect(read({ E2E_RPC_AVAX: "https://node.test/key", E2E_RPC_BTC: "", OTHER: "x" })).toEqual({
    AVAX: "https://node.test/key",
  });
});

test("refuses a mistyped chain or URL without printing the URL", () => {
  expect(() => read({ E2E_RPC_AVALANCHE: "https://node.test/key" })).toThrow(/^E2E_RPC_AVALANCHE: AVALANCHE is not/);
  expect(() => read({ E2E_RPC_AVAX: "node.test/secret" })).toThrow(/^E2E_RPC_AVAX must be an http or https URL$/);
});
