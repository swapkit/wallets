import { describe, expect, it } from "bun:test";
import Transport from "@ledgerhq/hw-transport";
import { base64 } from "@scure/base";
import { Chain, UTXOScriptType } from "@swapkit/helpers";
import { getTronToolbox, verifyTronSignedMessage } from "@swapkit/toolboxes/tron";
import { getUtxoToolbox, verifyBitcoinSignedMessage } from "@swapkit/toolboxes/utxo";

import { TronLedger } from "../src/ledger/clients/tron";
import { BitcoinCashLedger, DashLedger, DogecoinLedger, LitecoinLedger } from "../src/ledger/clients/utxo";
import { withScriptTypeHeader } from "../src/ledger/helpers/messageSignature";

const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const SW_OK = [0x90, 0x00];

function derInteger(bytes: Uint8Array) {
  const firstNonZero = bytes.findIndex((byte) => byte !== 0);
  const minimal = bytes.subarray(firstNonZero);
  const body = (minimal[0] ?? 0) & 0x80 ? [0, ...minimal] : [...minimal];
  return [0x02, body.length, ...body];
}

function createLegacyMessageApp(sign: (message: string) => Promise<string>) {
  const transport = new Transport();
  let received = new Uint8Array();

  transport.exchange = async (apdu) => {
    const [p1, p2, data] = [apdu[2], apdu[3], apdu.subarray(5)];
    if (p1 === 0x00) {
      const chunk = p2 === 0x01 ? data.subarray(1 + (data[0] ?? 0) * 4 + 2) : data;
      received = new Uint8Array([...received, ...chunk]);
      return Buffer.from(SW_OK);
    }

    const signature = base64.decode(await sign(new TextDecoder().decode(received)));
    const der = [...derInteger(signature.subarray(1, 33)), ...derInteger(signature.subarray(33))];
    return Buffer.from([0x30 + (((signature[0] ?? 0) - 27) & 1), der.length, ...der, ...SW_OK]);
  };

  return transport;
}

describe("ledger message signing", () => {
  it.each([
    [Chain.BitcoinCash, BitcoinCashLedger],
    [Chain.Dash, DashLedger],
    [Chain.Dogecoin, DogecoinLedger],
    [Chain.Litecoin, LitecoinLedger],
  ] as const)("returns a %s signature that proves the address", async (chain, client) => {
    const keystore = await getUtxoToolbox(chain, { phrase: PHRASE, scriptType: UTXOScriptType.P2PKH });
    const address = await keystore.getAddress();
    const sign = async (message: string) => (await keystore.signMessage?.(message)) ?? "";

    let shortR: string | undefined;
    for (let nonce = 0; !shortR; nonce++) {
      const message = `{"action":"cancel_and_withdraw","nonce":${nonce}}`;
      if (base64.decode(await sign(message))[1] === 0) shortR = message;
    }

    for (const message of ['{"action":"cancel_and_withdraw","payload":{"orderId":"Zażółć"}}', shortR]) {
      const signature = await client({
        derivationPath: "m/44'/0'/0'/0/0",
        transport: createLegacyMessageApp(sign),
      }).signMessage(message);
      expect(base64.decode(signature)).toHaveLength(65);
      expect(verifyBitcoinSignedMessage({ address, chain, message, signature })).toBe(true);
    }
  });

  it("marks a native SegWit signature with the SegWit header", async () => {
    const keystore = await getUtxoToolbox(Chain.Litecoin, { phrase: PHRASE, scriptType: UTXOScriptType.P2WPKH });
    const address = await keystore.getAddress();
    const sign = async (text: string) => (await keystore.signMessage?.(text)) ?? "";
    const message = '{"action":"cancel_and_withdraw","chain":"LTC"}';

    const deviceSignature = await LitecoinLedger({
      derivationPath: "m/84'/2'/0'/0/0",
      transport: createLegacyMessageApp(sign),
    }).signMessage(message);
    const signature = withScriptTypeHeader(deviceSignature, UTXOScriptType.P2WPKH);

    expect(address.startsWith("ltc1q")).toBe(true);
    expect(signature).toBe(await sign(message));
    expect(verifyBitcoinSignedMessage({ address, chain: Chain.Litecoin, message, signature })).toBe(true);
  });

  it("returns a Tron signature in the signMessageV2 encoding", async () => {
    const keystore = getTronToolbox({ phrase: PHRASE });
    const address = await keystore.getAddress();
    const message = '{"action":"cancel_and_withdraw","chain":"TRON"}';
    const expected = (await keystore.signMessage?.(message)) ?? "";

    const transport = new Transport();
    transport.exchange = () => {
      const parity = (Number.parseInt(expected.slice(-2), 16) - 27).toString(16).padStart(2, "0");
      return Promise.resolve(Buffer.from(`${expected.slice(2, -2)}${parity}9000`, "hex"));
    };

    const signature = await TronLedger(undefined, transport).signMessage(message);
    expect(signature).toBe(expected);
    expect(verifyTronSignedMessage({ address, message, signature })).toBe(true);
  });

  it("tells the user to enable Blind signing when the Tron app refuses a message", async () => {
    const transport = new Transport();
    transport.exchange = () => Promise.resolve(Buffer.from([0x6a, 0x8c]));

    await expect(TronLedger(undefined, transport).signMessage("cancel")).rejects.toThrow("Blind signing");
  });
});
