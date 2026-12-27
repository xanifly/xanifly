const ANON_UPLOAD_PREFIX = "2f183a4e64493af3_";
const ID_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

function randomIdBody(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ID_ALPHABET[bytes[i]! % ID_ALPHABET.length];
  }
  return out;
}

export function generateOrgId(): string {
  return randomIdBody(8);
}

export function generateBranchId(): string {
  return randomIdBody(6);
}

export function toPublicUploadUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }

  const key = trimmed.replace(/^\/+/, "");
  const r2PublicUrl =
    typeof process !== "undefined" && process.env?.R2_PUBLIC_URL
      ? String(process.env.R2_PUBLIC_URL).trim().replace(/\/+$/, "")
      : "";
  if (r2PublicUrl) {
    return `${r2PublicUrl}/${encodeURIComponent(key)}`;
  }

  return `/uploads/${ANON_UPLOAD_PREFIX}${encodeURIComponent(key)}`;
}
