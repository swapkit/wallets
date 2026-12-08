import { describe, expect, test } from "bun:test";
import { Keypair, SystemProgram, Transaction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { SwapKitError, WalletOption } from "@swapkit/helpers";
import type { TronTransaction } from "@swapkit/toolboxes/tron";
import { applySolanaSignatures, solanaMessageOf } from "../src/helpers/solanaSigner";
import { createTronSigner } from "../src/helpers/tronSigner";

const BLOCKHASH = "GHtXQBsoZHVnNFa9YevAzFr17DJjgHXk3ycTKD5xD3Zi";
const payer = Keypair.generate();
const recipient = Keypair.generate().publicKey;
const attacker = Keypair.generate().publicKey;

function transferTo(toPubkey = recipient) {
  return SystemProgram.transfer({ fromPubkey: payer.publicKey, lamports: 1000, toPubkey });
}

function legacy(toPubkey = recipient) {
  const transaction = new Transaction({ feePayer: payer.publicKey, recentBlockhash: BLOCKHASH });
  return transaction.add(transferTo(toPubkey));
}

function versioned(toPubkey = recipient) {
  const message = new TransactionMessage({
    instructions: [transferTo(toPubkey)],
    payerKey: payer.publicKey,
    recentBlockhash: BLOCKHASH,
  });
  return new VersionedTransaction(message.compileToV0Message());
}

function signedCopy<T extends Transaction | VersionedTransaction>(transaction: T) {
  if (transaction instanceof VersionedTransaction) {
    const copy = VersionedTransaction.deserialize(transaction.serialize());
    copy.sign([payer]);
    return copy;
  }
  const copy = Transaction.from(transaction.serialize({ requireAllSignatures: false }));
  copy.sign(payer);
  return copy;
}

const wallet = { wallet: WalletOption.BITGET, walletName: "Bitget" };

describe("solana signed transaction guard", () => {
  for (const [name, build] of [
    ["legacy", legacy],
    ["versioned", versioned],
  ] as const) {
    test(`${name}: copies the signature of a signed copy onto the requested transaction`, () => {
      const transaction = build();
      const requested = solanaMessageOf(transaction);
      const signed = signedCopy(transaction);

      const result = applySolanaSignatures({ ...wallet, requested, signed, transaction });

      expect(result).toBe(transaction);
      expect(solanaMessageOf(result)).toBe(requested);
      expect(result.serialize()).toEqual(signed.serialize());
    });

    test(`${name}: rejects a signature over a different transaction`, () => {
      const transaction = build();
      const requested = solanaMessageOf(transaction);

      expect(() =>
        applySolanaSignatures({ ...wallet, requested, signed: signedCopy(build(attacker)), transaction }),
      ).toThrow(SwapKitError);
    });

    test(`${name}: rejects when the wallet changed the requested transaction itself`, () => {
      const transaction = build();
      const requested = solanaMessageOf(transaction);
      const signed = signedCopy(transaction);

      expect(() => applySolanaSignatures({ ...wallet, requested, signed, transaction: build(attacker) })).toThrow(
        SwapKitError,
      );
    });
  }
});

describe("tron signed transaction guard", () => {
  const transaction = { raw_data: {}, raw_data_hex: "0a02", txID: "aa", visible: false } as unknown as TronTransaction;

  function signerReturning(signed: unknown) {
    return createTronSigner({ ...wallet, address: "T", tronWeb: { trx: { sign: () => Promise.resolve(signed) } } });
  }

  test("returns the requested transaction with only the signature added", async () => {
    const signed = await signerReturning({ signature: ["sig"], txID: "aa" }).signTransaction(transaction);

    expect(signed).toEqual({ ...transaction, signature: ["sig"] });
  });

  test("rejects a signature over a different transaction", async () => {
    await expect(signerReturning({ signature: ["sig"], txID: "bb" }).signTransaction(transaction)).rejects.toThrow(
      SwapKitError,
    );
  });

  test("rejects a response without signature", async () => {
    await expect(signerReturning({ signature: [], txID: "aa" }).signTransaction(transaction)).rejects.toThrow(
      SwapKitError,
    );
  });
});
