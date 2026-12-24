import "server-only";
import { hasToolAccess, toolEndsAt, type AccessGrant } from "@/lib/access";
import {
  decryptLicenseKey,
  encryptLicenseKey,
  generateLicenseKey,
  hashLicenseKey,
  licenseKeyLast4,
  licenseKeyPrefix,
  licenseSigningSecret,
} from "@/lib/license/crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export type LicenseRecord = {
  id: string;
  userId: string;
  keyPrefix: string;
  keyLast4: string;
  status: "active" | "revoked";
  lastVerifiedAt: string | null;
};

export type IssuedLicense = LicenseRecord & { licenseKey: string };

function requireSecret(): string {
  const secret = licenseSigningSecret();
  if (!secret) throw new Error("Missing LICENSE_SIGNING_SECRET");
  return secret;
}

export async function getActiveLicense(userId: string): Promise<IssuedLicense | null> {
  const secret = requireSecret();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("license_keys")
    .select("id, user_id, key_prefix, key_last4, key_ciphertext, status, last_verified_at")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id as string,
    userId: data.user_id as string,
    keyPrefix: data.key_prefix as string,
    keyLast4: data.key_last4 as string,
    status: "active",
    lastVerifiedAt: (data.last_verified_at as string | null) ?? null,
    licenseKey: decryptLicenseKey(data.key_ciphertext as string, secret),
  };
}

export async function issueLicenseKey(userId: string): Promise<IssuedLicense> {
  const existing = await getActiveLicense(userId);
  if (existing) return existing;
  return rotateLicenseKey(userId);
}

export async function rotateLicenseKey(userId: string): Promise<IssuedLicense> {
  const secret = requireSecret();
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { error: revokeError } = await admin
    .from("license_keys")
    .update({ status: "revoked", revoked_at: now })
    .eq("user_id", userId)
    .eq("status", "active");
  if (revokeError) throw revokeError;

  const licenseKey = generateLicenseKey();
  const row = {
    user_id: userId,
    key_prefix: licenseKeyPrefix(licenseKey),
    key_hash: hashLicenseKey(licenseKey),
    key_last4: licenseKeyLast4(licenseKey),
    key_ciphertext: encryptLicenseKey(licenseKey, secret),
    status: "active",
  };
  const { data, error } = await admin.from("license_keys").insert(row).select("id, last_verified_at").single();
  if (error) throw error;
  return {
    id: data.id as string,
    userId,
    keyPrefix: row.key_prefix,
    keyLast4: row.key_last4,
    status: "active",
    lastVerifiedAt: (data.last_verified_at as string | null) ?? null,
    licenseKey,
  };
}

export async function lookupLicenseByKey(licenseKey: string): Promise<{
  id: string;
  userId: string;
  status: "active" | "revoked";
} | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("license_keys")
    .select("id, user_id, status")
    .eq("key_hash", hashLicenseKey(licenseKey))
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id as string,
    userId: data.user_id as string,
    status: data.status as "active" | "revoked",
  };
}

export async function markLicenseVerified(
  id: string,
  app: string,
  version: string,
  now: Date,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("license_keys")
    .update({
      last_verified_at: now.toISOString(),
      last_app: app,
      last_app_version: version,
    })
    .eq("id", id);
  if (error) throw error;
}

export async function loadUserGrants(userId: string): Promise<AccessGrant[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("entitlements")
    .select("access, status, starts_at, ends_at")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    access: row.access as "course" | "tool",
    status: row.status as "active" | "revoked",
    startsAt: new Date(row.starts_at as string),
    endsAt: row.ends_at ? new Date(row.ends_at as string) : null,
  }));
}

export function toolAccessSnapshot(grants: AccessGrant[], now: Date) {
  return {
    active: hasToolAccess(grants, now),
    expiresAt: toolEndsAt(grants, now),
  };
}
