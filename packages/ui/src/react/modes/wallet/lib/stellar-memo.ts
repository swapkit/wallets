import { Chain } from "@swapkit/helpers";
import type { StellarMemoType } from "@swapkit/toolboxes/stellar";

export type { StellarMemoType };

export const STELLAR_MEMO_TYPES: ReadonlyArray<{ key: StellarMemoType; label: string; placeholder?: string }> = [
  { key: "text", label: "Text" },
  { key: "id", label: "ID", placeholder: "Numeric ID from the exchange" },
  { key: "hash", label: "Hash", placeholder: "64 hex characters" },
  { key: "return", label: "Return", placeholder: "64 hex characters" },
];

export function getMemoTypeForChain(chain: Chain, type: StellarMemoType) {
  return chain === Chain.Stellar ? type : undefined;
}

export function getStellarMemoType(type?: StellarMemoType) {
  return STELLAR_MEMO_TYPES.find(({ key }) => key === type);
}
