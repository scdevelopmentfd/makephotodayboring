import "server-only";
import type { BillingStore, GrantDraft, SubscriptionSnapshot } from "@/lib/billing/types";
import { issueLicenseKey } from "@/lib/license/store";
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
    async saveSubscription(snapshot: SubscriptionSnapshot) {
      let userId = snapshot.userId ?? null;
      if (!userId && snapshot.subscriptionId) {
        userId = await this.findUserIdBySubscription(snapshot.subscriptionId);
      }
      if (!userId && snapshot.customerId) {
        userId = await this.findUserIdByCustomer(snapshot.customerId);
      }
      if (!userId) return;
      const patch: Record<string, unknown> = {
        stripe_subscription_id: snapshot.subscriptionId,
        subscription_status: snapshot.status,
        cancel_at_period_end: snapshot.cancelAtPeriodEnd,
      };
      if (snapshot.customerId) patch.stripe_customer_id = snapshot.customerId;
      if (snapshot.periodEnd) patch.subscription_period_end = snapshot.periodEnd.toISOString();
      const { error } = await admin.from("profiles").update(patch).eq("id", userId);
      if (error) throw error;
    },
    async findUserIdByCustomer(customerId) {
      const { data, error } = await admin
        .from("profiles")
        .select("id")
        .eq("stripe_customer_id", customerId)
        .maybeSingle();
      if (error) throw error;
      return (data?.id as string | undefined) ?? null;
    },
    async findUserIdBySubscription(subscriptionId) {
      const { data, error } = await admin
        .from("profiles")
        .select("id")
        .eq("stripe_subscription_id", subscriptionId)
        .maybeSingle();
      if (error) throw error;
      return (data?.id as string | undefined) ?? null;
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
        stripe_subscription_id: grant.subscriptionId || null,
        starts_at: grant.startsAt.toISOString(),
        ends_at: grant.endsAt ? grant.endsAt.toISOString() : null,
      });
      if (error?.code === "23505") return "exists";
      if (error) throw error;
      return "inserted";
    },
    async upsertToolGrant(grant: GrantDraft) {
      if (grant.access !== "tool" || !grant.endsAt) {
        throw new Error("Tool grants need ends_at");
      }
      let query = admin
        .from("entitlements")
        .select("id, ends_at, stripe_payment_intent_id")
        .eq("user_id", grant.userId)
        .eq("access", "tool")
        .eq("status", "active")
        .order("ends_at", { ascending: false })
        .limit(1);
      if (grant.subscriptionId) {
        query = query.eq("stripe_subscription_id", grant.subscriptionId);
      }
      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      if (data?.id) {
        const currentEnd = data.ends_at ? new Date(data.ends_at as string) : null;
        const nextEnd =
          currentEnd && currentEnd.getTime() > grant.endsAt.getTime() ? currentEnd : grant.endsAt;
        const patch: Record<string, unknown> = {
          ends_at: nextEnd.toISOString(),
          stripe_subscription_id: grant.subscriptionId || null,
        };
        if (grant.paymentIntentId) patch.stripe_payment_intent_id = grant.paymentIntentId;
        if (grant.sessionId) patch.stripe_checkout_session_id = grant.sessionId;
        const { error: updateError } = await admin.from("entitlements").update(patch).eq("id", data.id);
        if (updateError) throw updateError;
        return;
      }
      await this.insertGrant(grant);
    },
    async attachPaymentIntent({ userId, subscriptionId, sessionId, paymentIntentId }) {
      let query = admin
        .from("entitlements")
        .update({ stripe_payment_intent_id: paymentIntentId })
        .eq("user_id", userId)
        .eq("status", "active");
      if (subscriptionId) query = query.eq("stripe_subscription_id", subscriptionId);
      else if (sessionId) query = query.eq("stripe_checkout_session_id", sessionId);
      const { error } = await query;
      if (error) throw error;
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
    async hasCourseAccess(userId, now) {
      const { data, error } = await admin
        .from("entitlements")
        .select("id")
        .eq("user_id", userId)
        .eq("access", "course")
        .eq("status", "active")
        .lte("starts_at", now.toISOString())
        .limit(1);
      if (error) throw error;
      return Boolean(data?.length);
    },
    async hasActiveToolAccess(userId, now) {
      const ends = await this.listActiveToolEnds(userId);
      return ends.some((end) => end.getTime() > now.getTime());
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
        .select("id, user_id");
      if (error) throw error;
      return data?.length ?? 0;
    },
    async revokeLicensesIfNoToolAccess(userId, now) {
      if (await this.hasActiveToolAccess(userId, now)) return;
      const { error } = await admin
        .from("license_keys")
        .update({ status: "revoked", revoked_at: now.toISOString() })
        .eq("user_id", userId)
        .eq("status", "active");
      if (error) throw error;
    },
    async ensureLicenseKey(userId) {
      if (!process.env.LICENSE_SIGNING_SECRET) return;
      await issueLicenseKey(userId);
    },
  };
}
