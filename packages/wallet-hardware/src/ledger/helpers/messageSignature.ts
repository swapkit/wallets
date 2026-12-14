import { base64, hex } from "@scure/base";
import { UTXOScriptType } from "@swapkit/helpers";

export function toMessageHex(message: string) {
  return hex.encode(new TextEncoder().encode(message));
}

export function toBIP137Signature({ header, r, s }: { header: number; r: string; s: string }) {
  const [rHex, sHex] = [r, s].map((part) => part.replace(/^0x/, "").padStart(64, "0"));
  return base64.encode(hex.decode(`${header.toString(16).padStart(2, "0")}${rHex}${sHex}`));
}

export function withScriptTypeHeader(signature: string, scriptType: UTXOScriptType) {
  const bytes = base64.decode(signature);
  const recovery = ((bytes[0] ?? 27) - 27) & 3;
  bytes[0] = (scriptType === UTXOScriptType.P2WPKH ? 39 : 31) + recovery;
  return base64.encode(bytes);
}
