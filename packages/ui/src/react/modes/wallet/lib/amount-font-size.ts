export const AMOUNT_BASE_FONT_SIZE = 56;
const AMOUNT_MIN_FONT_SIZE = 16;
export const AMOUNT_FONT_STEPS: readonly number[] = [56, 48, 40, 34, 28, 24, 20, AMOUNT_MIN_FONT_SIZE];

export function getAmountFontSize({
  naturalWidth,
  availableWidth,
  baseSize = AMOUNT_BASE_FONT_SIZE,
}: {
  naturalWidth: number;
  availableWidth: number;
  baseSize?: number;
}): number {
  if (naturalWidth <= 0 || availableWidth <= 0) return baseSize;
  const fitting = AMOUNT_FONT_STEPS.find((size) => (naturalWidth * size) / baseSize <= availableWidth);
  return fitting ?? AMOUNT_MIN_FONT_SIZE;
}
