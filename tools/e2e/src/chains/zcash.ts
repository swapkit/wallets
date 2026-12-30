import { Chain } from "@swapkit/helpers";
import { getUtxoApi } from "@swapkit/toolboxes/utxo";
import { concat, encodeBase58, getBytes, hexlify, sha256 } from "ethers";

export type ZcashOutput = { address: string; amount: bigint };

// Version 5 and its group, with which every transaction the Ledger signs starts
const V5_HEADER = "050000800a27a726";
const PAYS_ADDRESS = /^76a914([0-9a-f]{40})88ac$/;
const PAYS_SCRIPT = /^a914([0-9a-f]{40})87$/;

// Has a transaction that could be sent, whatever the node it goes to
export const isBroadcast = ({ body = "", url }: { body?: string | null; url: string }) =>
  /sendtx|push\/transaction|broadcast/i.test(url) || `${url} ${body ?? ""}`.toLowerCase().includes(V5_HEADER);

function reader(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  const take = (length: number) => {
    if (offset + length > bytes.length) throw new Error("The Zcash transaction ends too early");
    offset += length;
    return bytes.slice(offset - length, offset);
  };
  const amount = () => {
    take(8);
    return view.getBigUint64(offset - 8, true);
  };
  const size = () => {
    const [first = 0] = take(1);
    if (first < 0xfd) return first;
    if (first !== 0xfd) throw new Error("The Zcash transaction is larger than expected");
    take(2);
    return view.getUint16(offset - 2, true);
  };
  return { amount, size, take };
}

function addressOf(script: Uint8Array) {
  const code = hexlify(script).slice(2);
  const [, publicKeyHash] = PAYS_ADDRESS.exec(code) ?? [];
  const [, scriptHash] = PAYS_SCRIPT.exec(code) ?? [];
  if (!(publicKeyHash || scriptHash)) throw new Error(`The output pays no address: ${code}`);
  const payload = publicKeyHash ? `0x1cb8${publicKeyHash}` : `0x1cbd${scriptHash}`;
  return encodeBase58(concat([payload, sha256(sha256(payload)).slice(0, 10)]));
}

// Read by hand, so nothing the widget uses to build or sign it can hide a mistake
export function readTransaction(bytes: Uint8Array) {
  const { amount, size, take } = reader(bytes);
  if (hexlify(take(8)) !== `0x${V5_HEADER}`) throw new Error("Not a version 5 Zcash transaction");
  take(12);
  const inputs = Array.from({ length: size() }, () => {
    const id = hexlify(take(32).reverse()).slice(2);
    const index = Buffer.from(take(4)).readUInt32LE();
    take(size());
    take(4);
    return `${id}:${index}`;
  });
  const outputs = Array.from({ length: size() }, (): ZcashOutput => {
    const paid = amount();
    return { address: addressOf(take(size())), amount: paid };
  });
  return { inputs, outputs };
}

// The transaction of a route, with the fee its inputs leave
export function readPsbt(base64: string) {
  const { size, take } = reader(getBytes(Buffer.from(base64, "base64")));
  take(5);
  const readMap = () => {
    const fields = new Map<string, Uint8Array>();
    for (let length = size(); length > 0; length = size()) fields.set(hexlify(take(length)), take(size()));
    return fields;
  };
  const transaction = readTransaction(readMap().get("0x00") ?? new Uint8Array());
  const spent = transaction.inputs.reduce((total) => {
    const output = readMap().get("0x01");
    if (!output) throw new Error("The route does not say what an input holds");
    return total + reader(output).amount();
  }, 0n);
  const paid = transaction.outputs.reduce((total, { amount }) => total + amount, 0n);
  return { ...transaction, fee: spent - paid };
}

// As the network has it
export async function networkTransaction(id: string) {
  const deadline = Date.now() + 5 * 60_000;
  const api = getUtxoApi(Chain.Zcash);
  let failure = "";
  while (Date.now() < deadline) {
    const raw = await api.getRawTx(id).catch((error: Error) => {
      failure = error.message;
      return "";
    });
    if (raw) return { raw: raw.toLowerCase(), ...readTransaction(getBytes(`0x${raw}`)) };
    await new Promise((resolve) => setTimeout(resolve, 5_000));
  }
  throw new Error(`Could not read ${id} from the Zcash network. ${failure}`);
}
