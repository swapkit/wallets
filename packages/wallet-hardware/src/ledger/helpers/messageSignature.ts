import { base64, hex } from "@scure/base";

export function toMessageHex(message: string) {
  return hex.encode(new TextEncoder().encode(message));
}

// Header byte, then r and s as 32 bytes each. LedgerJS strips the leading zero bytes of r and s.
export function toBIP137Signature({ header, r, s }: { header: number; r: string; s: string }) {
  const [rHex, sHex] = [r, s].map((part) => part.replace(/^0x/, "").padStart(64, "0"));
  return base64.encode(hex.decode(`${header.toString(16).padStart(2, "0")}${rHex}${sHex}`));
}
