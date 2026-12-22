/**
 * Normalize Indonesian WhatsApp / phone numbers into `628...` digits.
 */
export function normalizeGuardianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

/**
 * Generate default QR token from NIS when omitted.
 */
export function buildDefaultQrToken(nis: string): string {
  const clean = nis.trim().toUpperCase().replace(/\s+/g, "");
  return clean ? `TBI4-${clean}` : `TBI4-${Date.now()}`;
}
