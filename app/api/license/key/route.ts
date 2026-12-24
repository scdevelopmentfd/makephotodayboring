import { hasToolAccess } from "@/lib/access";
import { allowFixtureSession } from "@/lib/flags";
import { licenseSigningSecret } from "@/lib/license/crypto";
import { getActiveLicense, issueLicenseKey, rotateLicenseKey } from "@/lib/license/store";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { getViewer } from "@/lib/viewer";

async function requireToolMember() {
  if (allowFixtureSession()) {
    return { error: Response.json({ error: "License keys are off in the local preview." }, { status: 503 }) };
  }
  const viewer = await getViewer();
  if (!viewer) return { error: Response.json({ error: "Sign in first." }, { status: 401 }) };
  if (!hasToolAccess(viewer.grants, new Date())) {
    return { error: Response.json({ error: "Active tool access required." }, { status: 403 }) };
  }
  if (!licenseSigningSecret() || !isServiceRoleConfigured()) {
    return { error: Response.json({ error: "License keys are not configured." }, { status: 503 }) };
  }
  return { viewer };
}

export async function GET() {
  const gate = await requireToolMember();
  if ("error" in gate && gate.error) return gate.error;
  const viewer = gate.viewer!;
  const license = (await getActiveLicense(viewer.id)) ?? (await issueLicenseKey(viewer.id));
  return Response.json({
    license_key: license.licenseKey,
    key_prefix: license.keyPrefix,
    key_last4: license.keyLast4,
    last_verified_at: license.lastVerifiedAt,
  });
}

export async function POST() {
  const gate = await requireToolMember();
  if ("error" in gate && gate.error) return gate.error;
  const viewer = gate.viewer!;
  const license = await rotateLicenseKey(viewer.id);
  return Response.json({
    license_key: license.licenseKey,
    key_prefix: license.keyPrefix,
    key_last4: license.keyLast4,
    last_verified_at: license.lastVerifiedAt,
    rotated: true,
  });
}
