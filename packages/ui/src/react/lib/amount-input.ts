import type { FormEvent } from "react";

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;
const AMOUNT_PATTERN = /^\d*\.?\d*$/;

function toAsciiDigit(char: string) {
  const code = char.charCodeAt(0);
  if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) return String(code - ARABIC_INDIC_ZERO);
  if (code >= EXTENDED_ARABIC_INDIC_ZERO && code <= EXTENDED_ARABIC_INDIC_ZERO + 9) {
    return String(code - EXTENDED_ARABIC_INDIC_ZERO);
  }
  return char;
}

export function isPlainAmount(value: string) {
  return value === "" || (AMOUNT_PATTERN.test(value) && /\d/.test(value));
}

// Number#toString switches to scientific notation below 1e-6, which no amount field accepts
export function toPlainAmount(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "";
  return value.toLocaleString("en-US", { maximumFractionDigits: 20, useGrouping: false });
}

// Returns null for anything that is not a plain decimal amount, so a stray keystroke never changes the value
export function parseAmountInput(value: string) {
  const normalized = Array.from(value.trim(), toAsciiDigit).join("").replace(/[,٫]/g, ".");
  if (!AMOUNT_PATTERN.test(normalized)) return null;

  return normalized.startsWith(".") ? `0${normalized}` : normalized;
}

export function preventInvalidAmountInput(event: FormEvent<HTMLInputElement>) {
  const data = (event.nativeEvent as InputEvent).data;
  if (!data) return;

  const { selectionEnd, selectionStart, value } = event.currentTarget;
  const next = `${value.slice(0, selectionStart ?? value.length)}${data}${value.slice(selectionEnd ?? value.length)}`;
  if (parseAmountInput(next) === null) event.preventDefault();
}
