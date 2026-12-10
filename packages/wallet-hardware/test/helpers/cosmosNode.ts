export const keepKeyAddress = "cosmos1keepkey";

// QueryAccountResponse { account: Any(BaseAccount { address, account_number: 17, sequence: 4 }) } in protobuf.
function encodeAccountResponse() {
  const field = (tag: number, bytes: Uint8Array) => [tag, bytes.length, ...bytes];
  const text = (value: string) => new TextEncoder().encode(value);
  const baseAccount = Uint8Array.from([...field(0x0a, text(keepKeyAddress)), 0x18, 17, 0x20, 4]);
  const account = Uint8Array.from([
    ...field(0x0a, text("/cosmos.auth.v1beta1.BaseAccount")),
    ...field(0x12, baseAccount),
  ]);
  return Buffer.from(field(0x0a, account)).toString("base64");
}

// A Cosmos Hub node over Tendermint JSON-RPC; the SwapKit gas endpoint (GET) returns no rate.
export function cosmosNodeMock(onRequest?: (method: string) => void) {
  return (_input: string | URL | Request, init?: RequestInit) => {
    if (!init?.body) return Promise.resolve(Response.json([]));

    const { id, method = "" } = JSON.parse(String(init.body)) as { id?: number; method?: string };
    onRequest?.(method);

    const result =
      method === "abci_query"
        ? { response: { code: 0, height: "1", value: encodeAccountResponse() } }
        : method === "broadcast_tx_sync"
          ? { code: 0, hash: "KEEPKEYTXHASH", log: "" }
          : { node_info: { network: "cosmoshub-4" }, sync_info: { latest_block_height: "1" } };
    return Promise.resolve(Response.json({ id, jsonrpc: "2.0", result }));
  };
}
