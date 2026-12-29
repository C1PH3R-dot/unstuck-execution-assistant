const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Returns the trimmed value only when it is a real calendar date in strict
 * YYYY-MM-DD form. Malformed strings and impossible dates such as 2026-02-30
 * both yield null, so model-generated dates are never trusted as-is.
 */
export function parseStrictIsoDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day;
  return isRealDate ? trimmed : null;
}

/**
 * A user-selected deadline always wins. The AI-suggested date is used only
 * when the user gave none and that suggestion is a valid calendar date.
 */
export function resolveTaskDeadline(
  userDeadline: string | undefined,
  suggestedDeadline: unknown
): string | undefined {
  return parseStrictIsoDate(userDeadline) ?? parseStrictIsoDate(suggestedDeadline) ?? undefined;
}
