import { licenseSigningSecret } from "@/lib/license/crypto";
import { allowLicenseAttempt } from "@/lib/license/rate-limit";
import {
  loadUserGrants,
  lookupLicenseByKey,
  markLicenseVerified,
} from "@/lib/license/store";
import { verifyLicense } from "@/lib/license/verify";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

export async function POST(request: Request) {
  const secret = licenseSigningSecret();
  if (!secret || !isServiceRoleConfigured()) {
    return Response.json({ error: "License verification is not configured." }, { status: 503 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowLicenseAttempt(`verify:${ip}`)) {
    return Response.json({ error: "Too many requests." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as
    | { license_key?: unknown; app?: unknown; version?: unknown }
    | null;
  const result = await verifyLicense(
    {
      licenseKey: body?.license_key,
      app: body?.app,
      version: body?.version,
    },
    {
      lookupLicense: lookupLicenseByKey,
      loadGrants: loadUserGrants,
      markVerified: markLicenseVerified,
    },
    new Date(),
    secret,
  );
  return Response.json(result.body, { status: result.status });
}
