type ErrorLike = { cause?: unknown; code?: unknown; error?: unknown; errorKey?: unknown; message?: unknown };

const MAX_CAUSES = 5;
const MAX_LENGTH = 300;

const LONG_IDENTIFIER = /\b[a-zA-Z0-9]{26,}\b/g;

const isObject = (value: unknown): value is ErrorLike => typeof value === "object" && value !== null;

// Addresses, hashes and signed payloads come without a label in wallet messages
const cleanMessage = (message: string) => message.replace(LONG_IDENTIFIER, "[REDACTED]");

// Only these fields are read: wallets attach whole signed transactions to their errors
export function describeError(error: unknown): string | undefined {
  if (typeof error === "string") return cleanMessage(error).slice(0, MAX_LENGTH) || undefined;
  if (!isObject(error)) return undefined;

  const { code, errorKey, message } = error;
  const parts = [
    typeof errorKey === "string" ? errorKey : undefined,
    typeof code === "string" || typeof code === "number" ? `code ${code}` : undefined,
    typeof message === "string" && message !== errorKey ? cleanMessage(message) : undefined,
  ].filter(Boolean);

  return parts.join(": ").slice(0, MAX_LENGTH) || undefined;
}

export function getErrorCauses(error: unknown) {
  const causes: string[] = [];
  const seen = new Set<unknown>([error]);
  let current = isObject(error) ? (error.cause ?? error.error) : undefined;

  while (current && !seen.has(current) && causes.length < MAX_CAUSES) {
    seen.add(current);
    const description = describeError(current);
    if (description) causes.push(description);
    current = isObject(current) ? (current.cause ?? current.error) : undefined;
  }

  return causes;
}
