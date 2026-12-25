/**
 * Parse a count/amount the member typed, without ever rewriting the
 * field itself: the input keeps exactly what was typed (leading zeros,
 * commas, special characters). Only the stored numeric value is read
 * from it at save time.
 *
 * Returns null for an empty field, undefined for text that is not a
 * plain non-negative integer (so the caller can show an error and
 * leave the typed text untouched), otherwise the number.
 * Thousands commas and spaces are accepted as typed ("10,000").
 */
export function parseCountInput(raw: string): number | null | undefined {
  const text = raw.trim();
  if (!text) return null;
  if (!/^[0-9][0-9,\s]*$/.test(text)) return undefined;
  const value = Number(text.replace(/[,\s]/g, ''));
  return Number.isSafeInteger(value) ? value : undefined;
}
