import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function licenseSigningSecret(): string | null {
  const value = process.env.LICENSE_SIGNING_SECRET?.trim();
  return value || null;
}

export function normalizeLicenseKey(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function hashLicenseKey(raw: string): string {
  return createHash("sha256").update(normalizeLicenseKey(raw), "utf8").digest("hex");
}

export function generateLicenseKey(): string {
  const bytes = randomBytes(16);
  let body = "";
  for (const byte of bytes) {
    body += KEY_ALPHABET[byte % KEY_ALPHABET.length];
  }
  return `MPDB-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}

export function licenseKeyPrefix(key: string): string {
  const normalized = normalizeLicenseKey(key);
  return normalized.slice(0, 9);
}

export function licenseKeyLast4(key: string): string {
  return normalizeLicenseKey(key).slice(-4);
}

function encryptionKey(secret: string): Buffer {
  return createHash("sha256").update(`mpdb-license-key:${secret}`, "utf8").digest();
}

export function encryptLicenseKey(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptLicenseKey(payload: string, secret: string): string {
  const [ivPart, tagPart, dataPart] = payload.split(".");
  if (!ivPart || !tagPart || !dataPart) throw new Error("Malformed license ciphertext");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(secret), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, "base64url")), decipher.final()]).toString("utf8");
}

export type LicenseVerifyPayload = {
  active: boolean;
  status: "active" | "expired" | "revoked" | "invalid";
  expires_at: string | null;
  offline_grace_days: number;
  renew_url: string;
  checked_at: string;
};

export function canonicalLicensePayload(payload: LicenseVerifyPayload): string {
  return JSON.stringify({
    active: payload.active,
    status: payload.status,
    expires_at: payload.expires_at,
    offline_grace_days: payload.offline_grace_days,
    renew_url: payload.renew_url,
    checked_at: payload.checked_at,
  });
}

export function signLicensePayload(payload: LicenseVerifyPayload, secret: string): string {
  return createHmac("sha256", secret).update(canonicalLicensePayload(payload), "utf8").digest("hex");
}

export function verifyLicenseSignature(
  payload: LicenseVerifyPayload,
  signature: string,
  secret: string,
): boolean {
  const expected = signLicensePayload(payload, secret);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function isLicenseKeyFormat(raw: string): boolean {
  return /^MPDB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalizeLicenseKey(raw));
}
