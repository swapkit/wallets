import { hex } from "@scure/base";
import type { Transaction, VersionedTransaction } from "@solana/web3.js";
import { Chain, SwapKitError, type WalletOption } from "@swapkit/helpers";

export type SolanaTransaction = Transaction | VersionedTransaction;

export function solanaMessageOf(transaction: SolanaTransaction) {
  return hex.encode("version" in transaction ? transaction.message.serialize() : transaction.serializeMessage());
}

export function applySolanaSignatures<T extends SolanaTransaction>({
  requested,
  signed,
  transaction,
  wallet,
  walletName,
}: {
  requested: string;
  signed: SolanaTransaction;
  transaction: T;
  wallet: WalletOption;
  walletName: string;
}) {
  if (solanaMessageOf(signed) !== requested || solanaMessageOf(transaction) !== requested) {
    throw new SwapKitError("core_transaction_failed", {
      chain: Chain.Solana,
      error: `${walletName} signed a different transaction than the one requested`,
      wallet,
    });
  }

  if (signed === transaction) return transaction;

  if ("version" in transaction) {
    transaction.signatures = (signed as VersionedTransaction).signatures;
  } else {
    for (const { publicKey, signature } of (signed as Transaction).signatures) {
      if (signature) transaction.addSignature(publicKey, signature);
    }
  }

  return transaction;
}
