import "server-only";
import type { BillingStore, GrantDraft } from "@/lib/billing/types";
import { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

async function productId(admin: Admin, slug: string): Promise<string> {
  const { data, error } = await admin.from("products").select("id").eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (!data?.id) throw new Error(`Missing product ${slug}. Apply the Supabase migration.`);
  return data.id as string;
}

export function createSupabaseBillingStore(): BillingStore {
  const admin = createAdminClient();
  return {
    async hasEvent(eventId) {
      const { data, error } = await admin
        .from("stripe_events")
        .select("event_id")
        .eq("event_id", eventId)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async recordEvent(eventId, type) {
      const { error } = await admin.from("stripe_events").insert({ event_id: eventId, type });
      if (error?.code === "23505") return "exists";
      if (error) throw error;
      return "inserted";
    },
    async saveStripeCustomer(userId, customerId) {
      const { error } = await admin
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", userId);
      if (error) throw error;
    },
    async insertGrant(grant: GrantDraft) {
      const id = await productId(admin, grant.productSlug);
      const { error } = await admin.from("entitlements").insert({
        user_id: grant.userId,
        product_id: id,
        access: grant.access,
        status: "active",
        source: grant.source,
        stripe_checkout_session_id: grant.sessionId || null,
        stripe_payment_intent_id: grant.paymentIntentId || null,
        starts_at: grant.startsAt.toISOString(),
        ends_at: grant.endsAt ? grant.endsAt.toISOString() : null,
      });
      if (error?.code === "23505") return "exists";
      if (error) throw error;
      return "inserted";
    },
    async listActiveToolEnds(userId) {
      const { data, error } = await admin
        .from("entitlements")
        .select("ends_at")
        .eq("user_id", userId)
        .eq("access", "tool")
        .eq("status", "active");
      if (error) throw error;
      return (data ?? [])
        .map((row) => (row.ends_at ? new Date(row.ends_at as string) : null))
        .filter((end): end is Date => end instanceof Date && !Number.isNaN(end.getTime()));
    },
    async revokeByPaymentIntent(paymentIntentId, reason, now) {
      const { data, error } = await admin
        .from("entitlements")
        .update({
          status: "revoked",
          revoked_at: now.toISOString(),
          revoke_reason: reason,
        })
        .eq("stripe_payment_intent_id", paymentIntentId)
        .eq("status", "active")
        .select("id");
      if (error) throw error;
      return data?.length ?? 0;
    },
  };
}
