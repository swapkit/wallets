import { expect } from "@playwright/test";
import { getNearToolbox } from "@swapkit/toolboxes/near";
import { loadSeedPhrase } from "../seed";

const NEAR_RPC = process.env.E2E_NEAR_RPC ?? "https://free.rpc.fastnear.com";

type Action = "CreateAccount" | Record<string, Record<string, unknown>>;
type Outcome = { outcome: { status: { Failure?: unknown } } };
export type NearTransaction = {
  receipts: { predecessor_id: string; receipt: { Action?: { actions: Action[] } }; receiver_id: string }[];
  receipts_outcome: Outcome[];
  status: { SuccessValue?: string };
  transaction: { actions: Action[]; public_key: string; receiver_id: string; signer_id: string };
};

async function rpc<T>(method: string, params: unknown) {
  const response = await fetch(NEAR_RPC, {
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  const { error, result }: { error?: { cause?: { name?: string } }; result?: T } = await response.json();
  if (error?.cause?.name === "UNKNOWN_ACCOUNT") return null;
  if (!result) throw new Error(`${NEAR_RPC} answered ${response.status}: ${JSON.stringify(error)}`);
  return result;
}

const view = <T>(request_type: string, account_id: string) =>
  rpc<T>("query", { account_id, finality: "final", request_type });

export async function nearAddressFromSeed() {
  const toolbox = getNearToolbox({ phrase: await loadSeedPhrase() });
  return toolbox.getAddress();
}

export async function nearBalance(accountId: string) {
  return BigInt((await view<{ amount: string }>("view_account", accountId))?.amount ?? 0);
}

// Null when the account does not exist
export async function nearKeys(accountId: string) {
  const list = await view<{ keys: { access_key: { permission: unknown }; public_key: string }[] }>(
    "view_access_key_list",
    accountId,
  );
  return list?.keys.map(({ access_key, public_key }) => ({ permission: access_key.permission, public_key })) ?? null;
}

// Read from the network once it is final, never from the widget
export async function nearTransaction(hash: string, sender: string) {
  let found: NearTransaction | null = null;
  await expect
    .poll(
      async () => {
        found = await rpc<NearTransaction>("EXPERIMENTAL_tx_status", {
          sender_account_id: sender,
          tx_hash: hash,
          wait_until: "FINAL",
        }).catch(() => null);
        return !!found;
      },
      { intervals: [3_000], timeout: 2 * 60_000 },
    )
    .toBe(true);
  return found as unknown as NearTransaction;
}
