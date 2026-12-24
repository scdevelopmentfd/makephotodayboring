import { describe, expect, it } from "vitest";
import { addMonthsUtc } from "@/lib/dates";
import {
  generateLicenseKey,
  hashLicenseKey,
  signLicensePayload,
  verifyLicenseSignature,
} from "@/lib/license/crypto";
import { verifyLicense, type VerifyStore } from "@/lib/license/verify";
import type { AccessGrant } from "@/lib/access";

const NOW = new Date("2026-06-01T12:00:00.000Z");
const SECRET = "license-test-secret";
const KEY = "MPDB-ABCD-EFGH-JKLM-NPQR";

function grant(partial: Partial<AccessGrant> & Pick<AccessGrant, "access">): AccessGrant {
  return {
    status: "active",
    startsAt: NOW,
    endsAt: partial.access === "course" ? null : addMonthsUtc(NOW, 12),
    ...partial,
  };
}

function store(options: {
  status?: "active" | "revoked" | "missing";
  grants?: AccessGrant[];
}): VerifyStore & { verified: string[] } {
  const verified: string[] = [];
  return {
    verified,
    async lookupLicense(licenseKey) {
      if (options.status === "missing" || hashLicenseKey(licenseKey) !== hashLicenseKey(KEY)) return null;
      return { id: "lic_1", userId: "user-1", status: options.status === "revoked" ? "revoked" : "active" };
    },
    async loadGrants() {
      return options.grants ?? [grant({ access: "course" }), grant({ access: "tool" })];
    },
    async markVerified(id) {
      verified.push(id);
    },
  };
}

describe("license verify", () => {
  it("accepts an active key with a current tool entitlement", async () => {
    const memory = store({});
    const result = await verifyLicense(
      { licenseKey: KEY, app: "rostershot", version: "0.1.0" },
      memory,
      NOW,
      SECRET,
    );
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ active: true, status: "active", offline_grace_days: 14 });
    if ("signature" in result.body) {
      expect(verifyLicenseSignature(result.body, result.body.signature, SECRET)).toBe(true);
    }
    expect(memory.verified).toEqual(["lic_1"]);
  });

  it("returns expired when the tool entitlement has lapsed", async () => {
    const memory = store({
      grants: [
        grant({ access: "course" }),
        grant({ access: "tool", endsAt: new Date("2026-05-01T00:00:00.000Z") }),
      ],
    });
    const result = await verifyLicense(
      { licenseKey: KEY, app: "jobfolders", version: "0.1.0" },
      memory,
      NOW,
      SECRET,
    );
    expect(result.body).toMatchObject({ active: false, status: "expired" });
  });

  it("returns revoked for a regenerated key", async () => {
    const result = await verifyLicense(
      { licenseKey: KEY, app: "leagueclean", version: "0.1.0" },
      store({ status: "revoked" }),
      NOW,
      SECRET,
    );
    expect(result.body).toMatchObject({ active: false, status: "revoked" });
  });

  it("returns invalid for an unknown key and does not leak account data", async () => {
    const result = await verifyLicense(
      { licenseKey: generateLicenseKey(), app: "rostergrade", version: "0.1.0" },
      store({ status: "missing" }),
      NOW,
      SECRET,
    );
    expect(result.body).toMatchObject({ active: false, status: "invalid" });
    expect(JSON.stringify(result.body)).not.toMatch(/@|user-1|email/i);
  });

  it("rejects a tampered HMAC signature", async () => {
    const result = await verifyLicense(
      { licenseKey: KEY, app: "rostershot", version: "0.1.0" },
      store({}),
      NOW,
      SECRET,
    );
    if (!("signature" in result.body)) throw new Error("expected signed body");
    const tampered = { ...result.body, active: false };
    expect(verifyLicenseSignature(tampered, result.body.signature, SECRET)).toBe(false);
    expect(signLicensePayload(result.body, SECRET)).toBe(result.body.signature);
  });
});
