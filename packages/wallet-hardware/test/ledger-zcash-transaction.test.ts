import { afterAll, beforeEach, describe, expect, it, mock } from "bun:test";
import { DeviceActionStatus, type DeviceManagementKit } from "@ledgerhq/device-management-kit";
import type { LegacyCreateTransactionArg } from "@ledgerhq/device-signer-kit-zcash";
import * as realZcashSignerKit from "@ledgerhq/device-signer-kit-zcash";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { hex } from "@scure/base";
import { AssetValue, Chain, type GenericTransferParams } from "@swapkit/helpers";
import type { UTXOBuildTxParams } from "@swapkit/toolboxes/utxo";
import * as realUtxoToolbox from "@swapkit/toolboxes/utxo";
import {
  createPCZT,
  NETWORKS,
  type PCZT,
  type PCZTInput,
  type PCZTOpts,
  type PCZTOutput,
  p2pkh,
  Script,
  ZcashConsensusBranchId,
  ZcashPSBT,
  ZcashTransaction,
  ZcashVersionGroupId,
} from "@swapkit/utxo-signer";
import { of, throwError } from "rxjs";

const ACCOUNT_KEY = new Uint8Array(32).fill(1);
const ACCOUNT = p2pkh(secp256k1.getPublicKey(ACCOUNT_KEY), NETWORKS.zcash);
const ADDRESS = ACCOUNT.address as string;
const ACCOUNT_SCRIPT = hex.decode("76a91479b000887626b294a914501a4cd226b58b23598388ac");
const DEPOSIT_SCRIPT = hex.decode(`a914${"02".repeat(20)}87`);
const MEMO = "=:ETH.ETH:0x742d35Cc6634C0532925a3b844Bc454e4438f44e";
const V5_NU8 = {
  consensusBranchId: ZcashConsensusBranchId.NU8,
  expiryHeight: 0,
  lockTime: 0,
  version: 5,
  versionGroupId: ZcashVersionGroupId.NU5,
};

interface LedgerZcashTestWallet {
  signAndBroadcastTransaction: (transaction: PCZT | ZcashPSBT | ZcashTransaction) => Promise<string>;
  transfer: (params: GenericTransferParams) => Promise<string>;
}

const signCalls: LegacyCreateTransactionArg[] = [];
const broadcastTxs: string[] = [];
const rawTxs = new Map<string, string>();
const rawTxRequests: string[] = [];
let answerFromDevice: () => string = () => "";
let deviceError: unknown;
let zcashAppVersion = "3.12.0";

const realZcashSignerKitSnapshot = { ...realZcashSignerKit };
const realUtxoToolboxSnapshot = { ...realUtxoToolbox };

mock.module("@ledgerhq/device-signer-kit-zcash", () => ({
  ...realZcashSignerKitSnapshot,
  SignerZcashBuilder: class MockSignerZcashBuilder {
    build() {
      return {
        signTransaction: (args: LegacyCreateTransactionArg) => {
          signCalls.push(args);
          return {
            cancel: () => {},
            observable: deviceError
              ? throwError(() => deviceError)
              : of({ output: `0x${answerFromDevice()}`, status: DeviceActionStatus.Completed }),
          };
        },
      };
    }
  },
}));

mock.module("@swapkit/toolboxes/utxo", () => ({
  ...realUtxoToolboxSnapshot,
  getUtxoApi: () => ({
    getRawTx: (txid: string) => {
      rawTxRequests.push(txid);
      return Promise.resolve(rawTxs.get(txid) ?? "");
    },
  }),
  getUtxoToolbox: () => ({
    broadcastTx: (txHex: string) => {
      broadcastTxs.push(txHex);
      return Promise.resolve("broadcast-txid");
    },
    createTransaction: ({ assetValue, memo }: UTXOBuildTxParams) => {
      const { hash, txHex } = previousTransaction(30_000n);
      const tx = new ZcashTransaction(V5_NU8);
      tx.addInput({ index: 0, script: ACCOUNT_SCRIPT, txid: hex.decode(hash), value: 30_000n });
      tx.addOutput({ amount: assetValue.getBaseValue("bigint"), script: DEPOSIT_SCRIPT });
      if (memo) tx.addOutput({ amount: 0n, script: realUtxoToolboxSnapshot.compileMemo(memo) });
      return Promise.resolve({ inputs: [{ hash, index: 0, txHex, value: 30_000 }], tx });
    },
    getFeeRates: () => Promise.resolve({ fast: 1 }),
  }),
}));

import { ledgerWallet } from "../src/ledger/index";

function previousTransaction(amount: bigint, script = ACCOUNT_SCRIPT) {
  const tx = new ZcashTransaction(V5_NU8);
  tx.addInput({ index: 0, scriptSig: Uint8Array.of(0x51), txid: new Uint8Array(32).fill(9), value: 0n });
  tx.addOutput({ amount, script });
  rawTxs.set(tx.id, tx.toHex());
  return { hash: tx.id, txHex: tx.toHex() };
}

type RouteOverrides = {
  extraOutputs?: PCZTOutput[];
  firstInput?: Partial<PCZTInput>;
  global?: PCZTOpts;
  previousScript?: Uint8Array;
};

// Two inputs of the account, the deposit first and the change back to the receive address
function routePCZT({ extraOutputs = [], firstInput, global, previousScript }: RouteOverrides = {}) {
  const pczt = createPCZT({ ...V5_NU8, ...global });
  const spend = (value: bigint, sequence: number) => ({
    index: 0,
    scriptPubkey: ACCOUNT_SCRIPT,
    sequence,
    txid: hex.decode(previousTransaction(value, previousScript).hash),
    value,
  });
  pczt.addInput({ ...spend(40_000n, 0xfffffffe), ...firstInput });
  pczt.addInput(spend(50_000n, 0xffffffff));
  pczt.addOutput({ scriptPubkey: DEPOSIT_SCRIPT, value: 60_000n });
  pczt.addOutput({ scriptPubkey: ACCOUNT_SCRIPT, value: 15_000n });
  for (const output of extraOutputs) pczt.addOutput(output);
  return pczt;
}

function routeTransaction({ firstOutputAmount = 60_000n, ...header }: PCZTOpts & { firstOutputAmount?: bigint } = {}) {
  const pczt = routePCZT();
  const tx = new ZcashTransaction({ ...V5_NU8, ...header });
  for (const inputIndex of [0, 1]) {
    const { index, scriptPubkey, sequence, txid, value } = pczt.getInput(inputIndex);
    tx.addInput({ index, script: scriptPubkey, sequence, txid, value });
  }
  tx.addOutput({ amount: firstOutputAmount, script: DEPOSIT_SCRIPT });
  tx.addOutput({ amount: 15_000n, script: ACCOUNT_SCRIPT });
  return tx;
}

function sign(tx: ZcashTransaction, key = ACCOUNT_KEY) {
  tx.signAllInputs(key, secp256k1.getPublicKey(key));
  return tx;
}

// Signs, then replaces the signature script of the second input
function signWithSecondScript(change: (signature: Uint8Array, publicKey: Uint8Array) => Uint8Array) {
  const signed = sign(routeTransaction());
  const tx = new ZcashTransaction(V5_NU8);
  for (const inputIndex of [0, 1]) {
    const input = signed.getInput(inputIndex);
    const [signature, publicKey] = Script.decode(input.scriptSig ?? new Uint8Array()) as Uint8Array[];
    const scriptSig =
      inputIndex === 1 && signature && publicKey ? change(signature, publicKey) : (input.scriptSig ?? new Uint8Array());
    tx.addInput({ ...input, scriptSig, value: input.value ?? 0n });
    tx.addOutput(signed.getOutput(inputIndex));
  }
  return tx;
}

async function connect() {
  const addChain = mock((_wallet: LedgerZcashTestWallet) => {});
  const dmk = {
    getDeviceSessionState: () => of({ currentApp: { name: "Zcash", version: zcashAppVersion } }),
  } as unknown as DeviceManagementKit;
  await ledgerWallet.connectLedger.connectWallet({ addChain: addChain as never })([Chain.Zcash], undefined, {
    address: ADDRESS,
    dmkSession: { dmk, sessionId: "zcash-session" },
  });
  const wallet = addChain.mock.calls[0]?.[0];
  if (!wallet) throw new Error("Zcash wallet was not added");
  return wallet;
}

function expectNothingSigned() {
  expect(signCalls).toHaveLength(0);
  expect(broadcastTxs).toHaveLength(0);
}

describe("Ledger Zcash transactions", () => {
  beforeEach(() => {
    signCalls.length = 0;
    broadcastTxs.length = 0;
    rawTxRequests.length = 0;
    rawTxs.clear();
    answerFromDevice = () => sign(routeTransaction()).toHex();
    deviceError = undefined;
    zcashAppVersion = "3.12.0";
  });

  afterAll(() => {
    mock.module("@ledgerhq/device-signer-kit-zcash", () => realZcashSignerKitSnapshot);
    mock.module("@swapkit/toolboxes/utxo", () => realUtxoToolboxSnapshot);
  });

  it.each([
    ["PCZT", () => routePCZT()],
    ["PSBT", () => new ZcashPSBT(routePCZT())],
    ["raw transaction parsed from bytes", () => ZcashTransaction.fromBytes(routeTransaction().toBytes())],
  ])("sends a route %s to the device unchanged and broadcasts the answer", async (_label, createRoute) => {
    const wallet = await connect();

    expect(await wallet.signAndBroadcastTransaction(createRoute())).toBe("broadcast-txid");

    const [args] = signCalls;
    expect(args).toMatchObject({
      associatedKeysets: ["44'/133'/0'/0/0", "44'/133'/0'/0/0"],
      blockHeight: 3_685_000,
      changePath: undefined,
      expiryHeight: hex.decode("00000000"),
      lockTime: 0,
      outputScriptHex: [
        "02",
        `60ea00000000000017a914${"02".repeat(20)}87`,
        "983a0000000000001976a91479b000887626b294a914501a4cd226b58b23598388ac",
      ].join(""),
    });
    expect(
      args?.inputs.map(([previous, index, , sequence]) => [previous.outputs?.[0]?.amount, index, sequence]),
    ).toEqual([
      [hex.decode("409c000000000000"), 0, 0xfffffffe],
      [hex.decode("50c3000000000000"), 0, 0xffffffff],
    ]);
    expect(broadcastTxs).toEqual([sign(routeTransaction()).toHex()]);
  });

  it.each([
    ["an output amount", { firstOutputAmount: 60_001n }],
    ["the lock time", { lockTime: 13 }],
    ["the expiry height", { expiryHeight: 3_740_000 }],
    ["the branch", { consensusBranchId: ZcashConsensusBranchId.NU7 }],
  ])("doesn't broadcast a signed transaction that changed %s", async (_label, change) => {
    const wallet = await connect();
    answerFromDevice = () => sign(routeTransaction(change)).toHex();

    await expect(wallet.signAndBroadcastTransaction(routePCZT())).rejects.toMatchObject({
      errorKey: "wallet_ledger_signing_error",
    });
    expect(signCalls).toHaveLength(1);
    expect(broadcastTxs).toHaveLength(0);
  });

  it("doesn't broadcast a transaction signed by another account", async () => {
    const wallet = await connect();
    answerFromDevice = () => sign(routeTransaction(), new Uint8Array(32).fill(2)).toHex();

    await expect(wallet.signAndBroadcastTransaction(routePCZT())).rejects.toMatchObject({
      errorKey: "wallet_ledger_signing_error",
      info: { message: expect.stringContaining("doesn't hold the Zcash account you connected") },
    });
    expect(broadcastTxs).toHaveLength(0);
  });

  it.each([
    ["missing", () => new Uint8Array()],
    ["tampered", (signature: Uint8Array, key: Uint8Array) => Script.encode([signature.with(20, 0), key])],
    [
      "not for the whole transaction",
      (signature: Uint8Array, key: Uint8Array) => Script.encode([signature.with(-1, 2), key]),
    ],
  ])("doesn't broadcast when a signature is %s", async (_label, change) => {
    const wallet = await connect();
    answerFromDevice = () => signWithSecondScript(change).toHex();

    await expect(wallet.signAndBroadcastTransaction(routePCZT())).rejects.toMatchObject({
      errorKey: "wallet_ledger_signing_error",
      info: { inputIndex: 1 },
    });
    expect(broadcastTxs).toHaveLength(0);
  });

  it("refuses a memo in a route and in a transfer before asking the device", async () => {
    const wallet = await connect();
    const refusal = {
      errorKey: "wallet_ledger_signing_error",
      info: { message: expect.stringContaining("with a memo") },
    };
    const memoOutput = { scriptPubkey: realUtxoToolboxSnapshot.compileMemo(MEMO), value: 0n };

    await expect(wallet.signAndBroadcastTransaction(routePCZT({ extraOutputs: [memoOutput] }))).rejects.toMatchObject(
      refusal,
    );
    await expect(
      wallet.transfer({
        assetValue: AssetValue.from({ chain: Chain.Zcash, value: "0.0001" }),
        memo: MEMO,
        recipient: ADDRESS,
      }),
    ).rejects.toMatchObject(refusal);
    expectNothingSigned();
  });

  const refusedRoutes: [string, RouteOverrides][] = [
    ["an output of 0 ZEC", { extraOutputs: [{ scriptPubkey: ACCOUNT_SCRIPT, value: 0n }] }],
    ["an output that is not an address", { extraOutputs: [{ scriptPubkey: Uint8Array.of(0x51), value: 1n }] }],
    ["version 4", { global: { version: 4, versionGroupId: ZcashVersionGroupId.SAPLING } }],
    ["an expiry height", { global: { expiryHeight: 3_740_000 } }],
    ["a lock time", { global: { lockTime: 12 } }],
    ["9 outputs", { extraOutputs: Array.from({ length: 7 }, () => ({ scriptPubkey: DEPOSIT_SCRIPT, value: 1_000n })) }],
    ["another coin", { global: { coinType: 1 } }],
    ["an input of another account", { firstInput: { scriptPubkey: DEPOSIT_SCRIPT } }],
    ["an input value that is not the real one", { firstInput: { value: 40_001n } }],
    ["an input whose real script is not the declared one", { previousScript: DEPOSIT_SCRIPT }],
    ["an input lock time requirement", { firstInput: { requiredHeightLocktime: 1 } }],
    ["an input already signed", { firstInput: { partialSig: [[new Uint8Array(33), new Uint8Array(71)]] } }],
  ];

  it.each(refusedRoutes)("refuses a route with %s before asking the device", async (_label, overrides) => {
    const wallet = await connect();

    await expect(wallet.signAndBroadcastTransaction(routePCZT(overrides))).rejects.toMatchObject({
      errorKey: "wallet_ledger_signing_error",
      info: { message: expect.any(String) },
    });
    expectNothingSigned();
  });

  it("refuses a previous transaction the API knows in neither byte order before asking the device", async () => {
    const wallet = await connect();
    const route = routePCZT();
    const txid = hex.encode(route.getInput(0).txid);
    const reversedTxid = hex.encode(route.getInput(0).txid.slice().reverse());
    rawTxs.delete(txid);

    await expect(wallet.signAndBroadcastTransaction(route)).rejects.toMatchObject({
      errorKey: "wallet_ledger_invalid_params",
      info: { inputIndex: 0, message: expect.any(String), reversedTxid, txid },
    });
    expect(rawTxRequests).toContain(reversedTxid);
    expectNothingSigned();
  });

  it.each([
    ["3.9.4", "6a80", "wallet_ledger_signing_error"],
    ["3.9.4", "6985", "wallet_connection_rejected_by_user"],
    ["3.12.0", "6a80", "wallet_ledger_transport_error"],
  ])("reports an app %s that answers %s as %s", async (version, errorCode, errorKey) => {
    const wallet = await connect();
    zcashAppVersion = version;
    deviceError = { _tag: "ZcashAppCommandError", errorCode };

    await expect(wallet.signAndBroadcastTransaction(routePCZT())).rejects.toMatchObject({ errorKey });
    expect(broadcastTxs).toHaveLength(0);
  });
});
