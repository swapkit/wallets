export function canReadClipboard() {
  return typeof navigator !== "undefined" && typeof navigator.clipboard?.readText === "function";
}

export async function readClipboardText() {
  if (!canReadClipboard()) return null;
  try {
    return (await navigator.clipboard.readText()).trim();
  } catch {
    return null;
  }
}
