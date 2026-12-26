/**
 * Normalizes Bangladeshi and international phone numbers to a consistent
 * comparison key so +8801838188585, 8801838188585, and 01838188585 match.
 */
export function normalizePhone(raw: unknown): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("8801") && digits.length === 13) {
    return digits.slice(2); // -> 01XXXXXXXXX
  }
  if (digits.startsWith("008801") && digits.length === 15) {
    return digits.slice(4); // -> 01XXXXXXXXX
  }
  return digits;
}

/** Extracts the first Bangladeshi mobile number (normalized to 01XXXXXXXXX) from free text. */
export function extractPhoneFromText(text: string): string | null {
  const m = String(text ?? "").match(/(?:\+?880|00880|0)?(1[3-9]\d{8})\b/);
  return m?.[1] ? `0${m[1]}` : null;
}
