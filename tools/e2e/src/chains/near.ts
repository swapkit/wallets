import { encodeBase58, randomBytes } from "ethers";
import type { Widget } from "../ui/widget";

// Answers for a wallet with a funded account and keeps its transactions from being sent. The rest is the real network
export async function simulateNearSends({ page }: Widget, account: () => string, createdAccount: string) {
  const sent: string[] = [];
  const hash = encodeBase58(randomBytes(32));
  const outcome = (executor_id: string) => ({ id: hash, outcome: { executor_id, status: { SuccessValue: "" } } });
  const status = () => ({
    receipts_outcome: [outcome(createdAccount)],
    status: { SuccessValue: "" },
    transaction: { hash, signer_id: account() },
    transaction_outcome: outcome(account()),
  });

  await page.route(/near/, (route) => {
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const answer = (result: unknown) => route.fulfill({ json: { id: body.id, jsonrpc: "2.0", result } });
    if (/^(send_tx|broadcast_tx_)/.test(body?.method ?? "")) {
      sent.push(Buffer.from(body.params.signed_tx_base64 ?? body.params[0], "base64").toString("latin1"));
      return answer(status());
    }
    if (/tx/.test(body?.method ?? "")) return answer(status());
    if (body?.params?.request_type === "view_access_key_list" && body.params.account_id === account()) {
      const public_key = `ed25519:${encodeBase58(`0x${account()}`)}`;
      return answer({ keys: [{ access_key: { nonce: 1, permission: "FullAccess" }, public_key }] });
    }
    return route.continue();
  });
  return sent;
}
