import type { LegacyTransactionOutput } from "@ledgerhq/device-signer-kit-zcash";
import { hex } from "@scure/base";
import { SwapKitError } from "@swapkit/helpers";
import type { PCZT, ZcashInput, ZcashPSBT, ZcashTransaction } from "@swapkit/utxo-signer";

export type LedgerZcashTransaction = PCZT | ZcashPSBT | ZcashTransaction;

export const PREVIOUS_TRANSACTION_MESSAGE =
  "We couldn't read a previous Zcash transaction that this one spends, so nothing was sent to your Ledger. Try again later or use another wallet.";

const UNSUPPORTED_MESSAGE = "Your Ledger can't sign this Zcash transaction. Try another route or wallet.";
const INPUT_MISMATCH_MESSAGE =
  "This Zcash transaction doesn't match the funds in your Ledger account, so it wasn't signed. Get a new quote and try again.";

const ZCASH_COIN_TYPE = 133;
// MAX_OUTPUTS_NUMBER in Ledger's app-zcash
const MAX_OUTPUTS = 8;
const OP_RETURN = 0x6a;
const P2PKH_OR_P2SH_SCRIPT = /^(?:76a914[0-9a-f]{40}88ac|a914[0-9a-f]{40}87)$/;

export function zcashSigningError(message: string, info: Record<string, unknown> = {}, cause?: unknown) {
  return new SwapKitError({ errorKey: "wallet_ledger_signing_error", info: { ...info, message } }, cause);
}

function unsupported(reason: string, info: Record<string, unknown> = {}) {
  return zcashSigningError(UNSUPPORTED_MESSAGE, { ...info, reason });
}

async function fromPCZT(pczt: PCZT) {
  const { ZcashTransaction } = await import("@swapkit/utxo-signer");
  const { coinType, consensusBranchId, expiryHeight, lockTime, proprietary, txVersion, versionGroupId } =
    pczt.getGlobal();
  if (proprietary?.length || (coinType ?? ZCASH_COIN_TYPE) !== ZCASH_COIN_TYPE) {
    throw unsupported("The transaction has global fields a Zcash transaction can't carry", { coinType });
  }

  const tx = new ZcashTransaction({ consensusBranchId, expiryHeight, lockTime, version: txVersion, versionGroupId });

  for (let inputIndex = 0; inputIndex < pczt.inputsLength; inputIndex++) {
    const input = pczt.getInput(inputIndex);
    const hasUnsupportedField =
      input.requiredHeightLocktime !== undefined ||
      input.requiredTimeLocktime !== undefined ||
      !!input.scriptSig?.length ||
      !!input.partialSig?.length ||
      !!input.proprietary?.length;
    if (hasUnsupportedField) {
      throw unsupported("The input has a lock time requirement, a signature or proprietary data", { inputIndex });
    }
    const { index, scriptPubkey, sequence, txid, value } = input;
    tx.addInput({ index, script: scriptPubkey, sequence, txid, value });
  }

  for (let outputIndex = 0; outputIndex < pczt.outputsLength; outputIndex++) {
    const { proprietary, scriptPubkey, value } = pczt.getOutput(outputIndex);
    if (proprietary?.length) throw unsupported("The output has proprietary data", { outputIndex });
    tx.addOutput({ amount: value, script: scriptPubkey });
  }

  return tx;
}

function toZcashTransaction(transaction: LedgerZcashTransaction) {
  if ("toPCZT" in transaction) return fromPCZT(transaction.toPCZT());
  if ("getGlobal" in transaction) return fromPCZT(transaction);
  return transaction;
}

function assertSignableOutputs(tx: ZcashTransaction) {
  if (tx.outputsLength === 0 || tx.outputsLength > MAX_OUTPUTS) {
    throw unsupported(`The Ledger Zcash app signs from 1 to ${MAX_OUTPUTS} outputs`, { outputCount: tx.outputsLength });
  }

  for (let outputIndex = 0; outputIndex < tx.outputsLength; outputIndex++) {
    const { amount, script } = tx.getOutput(outputIndex);
    if (script[0] === OP_RETURN) {
      throw zcashSigningError(
        "Your Ledger can't sign Zcash transactions with a memo. Remove the memo, or use another route or wallet.",
        { outputIndex },
      );
    }
    if (amount === 0n) {
      throw zcashSigningError(
        "Your Ledger can't sign Zcash transactions with an output of 0 ZEC. Try another route or wallet.",
        { outputIndex },
      );
    }
    if (!P2PKH_OR_P2SH_SCRIPT.test(hex.encode(script))) {
      throw unsupported("The Ledger Zcash app only pays P2PKH and P2SH outputs", { outputIndex });
    }
  }
}

/** Refuses, before the device is asked, whatever the Ledger Zcash app rejects or would sign differently. */
export async function toLedgerZcashTransaction({
  address,
  transaction,
}: {
  address: string;
  transaction: LedgerZcashTransaction;
}) {
  const { Address, NETWORKS, OutScript, ZcashVersion, ZcashVersionGroupId } = await import("@swapkit/utxo-signer");
  const tx = await toZcashTransaction(transaction);

  if (tx.version !== ZcashVersion.NU5 || tx.versionGroupId !== ZcashVersionGroupId.NU5) {
    throw unsupported("The Ledger Zcash app only signs version 5 transactions", {
      version: tx.version,
      versionGroupId: tx.versionGroupId,
    });
  }
  if (tx.inputsLength === 0) throw unsupported("The transaction has no transparent inputs");
  assertSignableOutputs(tx);

  const accountScript = hex.encode(OutScript.encode(Address(NETWORKS.zcash).decode(address)));
  for (let inputIndex = 0; inputIndex < tx.inputsLength; inputIndex++) {
    const { script } = tx.getInput(inputIndex);
    if (script && hex.encode(script) !== accountScript) {
      throw zcashSigningError(INPUT_MISMATCH_MESSAGE, {
        inputIndex,
        reason: "The input does not belong to the connected account",
      });
    }
  }

  return tx;
}

/** The device takes the fee from the previous transactions, so a wrong declared value would show another fee. */
export function assertInputMatchesPreviousOutput({
  input,
  inputIndex,
  previousOutput,
}: {
  input: ZcashInput;
  inputIndex: number;
  previousOutput: LegacyTransactionOutput;
}) {
  const { buffer, byteOffset } = previousOutput.amount;
  const previousValue = new DataView(buffer, byteOffset, 8).getBigUint64(0, true);
  const hasSameValue = input.value === undefined || input.value === previousValue;
  const hasSameScript = !input.script || hex.encode(input.script) === hex.encode(previousOutput.script);
  if (hasSameValue && hasSameScript) return;

  throw zcashSigningError(INPUT_MISMATCH_MESSAGE, {
    inputIndex,
    previousValue: previousValue.toString(),
    reason: "The input does not match the output it spends",
    value: input.value?.toString(),
  });
}

export async function assertSignedZcashTransaction({ signedHex, tx }: { signedHex: string; tx: ZcashTransaction }) {
  const { ZcashTransaction } = await import("@swapkit/utxo-signer");
  const message = "The transaction your Ledger signed isn't the one requested, so it wasn't sent. Try again.";

  let signedTxid: string;
  try {
    signedTxid = ZcashTransaction.fromHex(signedHex).id;
  } catch (error) {
    throw zcashSigningError(message, { reason: "The signed transaction can't be read" }, error);
  }

  // A v5 txid commits to the header, outpoints, sequences and outputs, and leaves the signatures out (ZIP 244)
  if (signedTxid !== tx.id) throw zcashSigningError(message, { requestedTxid: tx.id, signedTxid });
}
