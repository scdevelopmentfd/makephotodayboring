import { hasToolAccess, toolEndsAt, type AccessGrant } from "@/lib/access";
import {
  isLicenseKeyFormat,
  signLicensePayload,
  type LicenseVerifyPayload,
} from "@/lib/license/crypto";
import { siteUrl } from "@/lib/pricing";

export const OFFLINE_GRACE_DAYS = 14;

export type LicenseLookup = {
  id: string;
  userId: string;
  status: "active" | "revoked";
};

export type VerifyStore = {
  lookupLicense(licenseKey: string): Promise<LicenseLookup | null>;
  loadGrants(userId: string): Promise<AccessGrant[]>;
  markVerified(id: string, app: string, version: string, now: Date): Promise<void>;
};

export type VerifyInput = {
  licenseKey: unknown;
  app: unknown;
  version: unknown;
};

export type SignedLicenseResponse = LicenseVerifyPayload & { signature: string };

function asTrimmed(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

export function parseVerifyInput(input: VerifyInput):
  | { ok: true; licenseKey: string; app: string; version: string }
  | { ok: false; error: string } {
  const licenseKey = asTrimmed(input.licenseKey, 80);
  const app = asTrimmed(input.app, 40);
  const version = asTrimmed(input.version, 40);
  if (!licenseKey || !app || !version) {
    return { ok: false, error: "license_key, app, and version are required." };
  }
  if (!/^[a-z0-9._-]+$/i.test(app) || !/^[a-z0-9._+-]+$/i.test(version)) {
    return { ok: false, error: "app or version is invalid." };
  }
  return { ok: true, licenseKey, app, version };
}

function signed(
  payload: LicenseVerifyPayload,
  secret: string,
): SignedLicenseResponse {
  return { ...payload, signature: signLicensePayload(payload, secret) };
}

export async function verifyLicense(
  input: VerifyInput,
  store: VerifyStore,
  now: Date,
  secret: string,
): Promise<{ status: number; body: SignedLicenseResponse | { error: string } }> {
  const parsed = parseVerifyInput(input);
  const checkedAt = now.toISOString();
  const renewUrl = `${siteUrl()}/tools`;
  const base = {
    offline_grace_days: OFFLINE_GRACE_DAYS,
    renew_url: renewUrl,
    checked_at: checkedAt,
  };

  if (!parsed.ok) {
    return {
      status: 400,
      body: signed(
        { active: false, status: "invalid", expires_at: null, ...base },
        secret,
      ),
    };
  }

  if (!isLicenseKeyFormat(parsed.licenseKey)) {
    return {
      status: 200,
      body: signed(
        { active: false, status: "invalid", expires_at: null, ...base },
        secret,
      ),
    };
  }

  const record = await store.lookupLicense(parsed.licenseKey);
  if (!record) {
    return {
      status: 200,
      body: signed(
        { active: false, status: "invalid", expires_at: null, ...base },
        secret,
      ),
    };
  }

  if (record.status === "revoked") {
    await store.markVerified(record.id, parsed.app, parsed.version, now);
    return {
      status: 200,
      body: signed(
        { active: false, status: "revoked", expires_at: null, ...base },
        secret,
      ),
    };
  }

  const grants = await store.loadGrants(record.userId);
  const ends = toolEndsAt(grants, now);
  await store.markVerified(record.id, parsed.app, parsed.version, now);

  if (!hasToolAccess(grants, now) || !ends) {
    const latest = grants
      .filter((grant) => grant.access === "tool" && grant.endsAt)
      .map((grant) => grant.endsAt as Date)
      .sort((a, b) => b.getTime() - a.getTime())[0];
    return {
      status: 200,
      body: signed(
        {
          active: false,
          status: "expired",
          expires_at: latest ? latest.toISOString() : null,
          ...base,
        },
        secret,
      ),
    };
  }

  return {
    status: 200,
    body: signed(
      {
        active: true,
        status: "active",
        expires_at: ends.toISOString(),
        ...base,
      },
      secret,
    ),
  };
}
