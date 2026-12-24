"use server";

import { toolWindow } from "@/lib/dates";
import { PRICING, toolAccessMonths } from "@/lib/pricing";
import { issueLicenseKey } from "@/lib/license/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { getViewer } from "@/lib/viewer";

export type AdminState = { error: string; ok: string };

async function requireAdmin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return null;
  if (!isServiceRoleConfigured()) return null;
  return viewer;
}

export async function grantAccess(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const adminUser = await requireAdmin();
  if (!adminUser) return { error: "You cannot grant access from here.", ok: "" };
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const kind = String(formData.get("kind") || "");
  if (!email.includes("@")) return { error: "Enter the account email.", ok: "" };
  if (kind !== "course" && kind !== "tool" && kind !== "revoke") {
    return { error: "Pick an action.", ok: "" };
  }
  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (profileError || !profile) {
    return { error: "No account with that email yet. They need to sign up first.", ok: "" };
  }
  const userId = profile.id as string;
  const now = new Date();
  if (kind === "revoke") {
    const { error } = await admin
      .from("entitlements")
      .update({ status: "revoked", revoked_at: now.toISOString(), revoke_reason: "admin" })
      .eq("user_id", userId)
      .eq("status", "active");
    if (error) return { error: "Could not revoke access.", ok: "" };
    return { error: "", ok: `Revoked active access for ${email}.` };
  }
  const slug = kind === "course" ? PRICING.courseProductSlug : PRICING.renewalProductSlug;
  const { data: product, error: productError } = await admin.from("products").select("id").eq("slug", slug).maybeSingle();
  if (productError || !product) return { error: "Products are missing. Apply the migration.", ok: "" };
  if (kind === "course") {
    const { error } = await admin.from("entitlements").insert({
      user_id: userId,
      product_id: product.id,
      access: "course",
      status: "active",
      source: "manual",
      starts_at: now.toISOString(),
      ends_at: null,
    });
    if (error) return { error: "Could not grant the course.", ok: "" };
  }
  const { data: toolRows } = await admin
    .from("entitlements")
    .select("ends_at")
    .eq("user_id", userId)
    .eq("access", "tool")
    .eq("status", "active");
  const ends = (toolRows ?? [])
    .map((row) => (row.ends_at ? new Date(row.ends_at as string) : null))
    .filter((end): end is Date => end instanceof Date);
  const window = toolWindow(ends, now, toolAccessMonths());
  const { data: toolProduct } = await admin
    .from("products")
    .select("id")
    .eq("slug", kind === "course" ? PRICING.courseProductSlug : PRICING.renewalProductSlug)
    .maybeSingle();
  const { error: toolError } = await admin.from("entitlements").insert({
    user_id: userId,
    product_id: toolProduct?.id,
    access: "tool",
    status: "active",
    source: "manual",
    starts_at: window.startsAt.toISOString(),
    ends_at: window.endsAt.toISOString(),
  });
  if (toolError) return { error: "Could not grant the tool.", ok: "" };
  if (process.env.LICENSE_SIGNING_SECRET) {
    try {
      await issueLicenseKey(userId);
    } catch {
      // Access is granted even if the license key cannot be issued yet.
    }
  }
  return {
    error: "",
    ok: kind === "course" ? `Granted the guide and 12 months of the tool to ${email}.` : `Extended the tool for ${email}.`,
  };
}
