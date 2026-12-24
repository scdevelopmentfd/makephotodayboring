import "server-only";
import { io } from "next/cache";
import type { AccessGrant } from "@/lib/access";
import { allowFixtureSession } from "@/lib/flags";
import { fixtureViewer } from "@/lib/fixtures";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type ProgressRow = {
  moduleSlug: string;
  lessonSlug: string;
  completedAt: string | null;
};

export type Viewer = {
  id: string;
  email: string;
  displayName: string | null;
  isAdmin: boolean;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string | null;
  cancelAtPeriodEnd: boolean;
  subscriptionPeriodEnd: string | null;
  grants: AccessGrant[];
  progress: ProgressRow[];
};

type GrantRow = {
  access: "course" | "tool";
  status: "active" | "revoked";
  starts_at: string;
  ends_at: string | null;
};

function toGrant(row: GrantRow): AccessGrant {
  return {
    access: row.access,
    status: row.status,
    startsAt: new Date(row.starts_at),
    endsAt: row.ends_at ? new Date(row.ends_at) : null,
  };
}

export async function getViewer(): Promise<Viewer | null> {
  await io();
  if (allowFixtureSession()) return fixtureViewer();
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  let profile = (
    await supabase
      .from("profiles")
      .select(
        "email, display_name, is_admin, stripe_customer_id, stripe_subscription_id, subscription_status, cancel_at_period_end, subscription_period_end",
      )
      .eq("id", user.id)
      .maybeSingle()
  ).data;

  if (!profile && isServiceRoleConfigured() && user.email) {
    const admin = createAdminClient();
    await admin.from("profiles").upsert({
      id: user.id,
      email: user.email,
    });
    profile = (
      await supabase
        .from("profiles")
        .select(
          "email, display_name, is_admin, stripe_customer_id, stripe_subscription_id, subscription_status, cancel_at_period_end, subscription_period_end",
        )
        .eq("id", user.id)
        .maybeSingle()
    ).data;
  }

  const { data: grantRows } = await supabase
    .from("entitlements")
    .select("access, status, starts_at, ends_at")
    .eq("user_id", user.id);

  const { data: progressRows } = await supabase
    .from("progress")
    .select("module_slug, lesson_slug, completed_at")
    .eq("user_id", user.id);

  return {
    id: user.id,
    email: profile?.email || user.email || "",
    displayName: profile?.display_name ?? null,
    isAdmin: profile?.is_admin === true,
    stripeCustomerId: profile?.stripe_customer_id ?? null,
    stripeSubscriptionId: profile?.stripe_subscription_id ?? null,
    subscriptionStatus: profile?.subscription_status ?? null,
    cancelAtPeriodEnd: profile?.cancel_at_period_end === true,
    subscriptionPeriodEnd: profile?.subscription_period_end ?? null,
    grants: ((grantRows ?? []) as GrantRow[]).map(toGrant),
    progress: (progressRows ?? []).map((row) => ({
      moduleSlug: row.module_slug as string,
      lessonSlug: row.lesson_slug as string,
      completedAt: (row.completed_at as string | null) ?? null,
    })),
  };
}
