import type { BillingStore, GrantDraft, SubscriptionSnapshot } from "@/lib/billing/types";

export type StoredGrant = GrantDraft & {
  status: "active" | "revoked";
  revokeReason?: string;
};

export type StoredLicense = {
  userId: string;
  status: "active" | "revoked";
};

export function memoryStore() {
  const events = new Set<string>();
  const grants: StoredGrant[] = [];
  const customers = new Map<string, string>();
  const subscriptions = new Map<string, SubscriptionSnapshot>();
  const licenses: StoredLicense[] = [];

  const store: BillingStore = {
    async hasEvent(eventId) {
      return events.has(eventId);
    },
    async recordEvent(eventId) {
      if (events.has(eventId)) return "exists";
      events.add(eventId);
      return "inserted";
    },
    async saveStripeCustomer(userId, customerId) {
      customers.set(userId, customerId);
    },
    async saveSubscription(snapshot) {
      const userId =
        snapshot.userId ||
        [...subscriptions.values()].find((row) => row.subscriptionId === snapshot.subscriptionId)?.userId ||
        [...customers.entries()].find(([, customerId]) => customerId === snapshot.customerId)?.[0] ||
        null;
      subscriptions.set(snapshot.subscriptionId, { ...snapshot, userId });
    },
    async findUserIdByCustomer(customerId) {
      for (const [userId, stored] of customers) {
        if (stored === customerId) return userId;
      }
      return null;
    },
    async findUserIdBySubscription(subscriptionId) {
      return subscriptions.get(subscriptionId)?.userId ?? null;
    },
    async insertGrant(grant) {
      const duplicate = grants.some(
        (row) =>
          grant.sessionId &&
          row.sessionId === grant.sessionId &&
          row.access === grant.access &&
          row.status === "active",
      );
      if (duplicate) return "exists";
      if (grant.access === "tool" && !grant.endsAt) {
        throw new Error("Tool grants need ends_at");
      }
      grants.push({ ...grant, status: "active" });
      return "inserted";
    },
    async upsertToolGrant(grant) {
      if (grant.access !== "tool" || !grant.endsAt) throw new Error("Tool grants need ends_at");
      const existing = grants
        .filter(
          (row) =>
            row.userId === grant.userId &&
            row.access === "tool" &&
            row.status === "active" &&
            (!grant.subscriptionId || row.subscriptionId === grant.subscriptionId),
        )
        .sort((a, b) => (b.endsAt?.getTime() ?? 0) - (a.endsAt?.getTime() ?? 0))[0];
      if (existing) {
        if (!existing.endsAt || grant.endsAt > existing.endsAt) existing.endsAt = grant.endsAt;
        if (grant.paymentIntentId) existing.paymentIntentId = grant.paymentIntentId;
        if (grant.subscriptionId) existing.subscriptionId = grant.subscriptionId;
        return;
      }
      await this.insertGrant(grant);
    },
    async attachPaymentIntent({ userId, subscriptionId, paymentIntentId }) {
      for (const row of grants) {
        if (row.userId !== userId || row.status !== "active") continue;
        if (subscriptionId && row.subscriptionId !== subscriptionId) continue;
        row.paymentIntentId = paymentIntentId;
      }
    },
    async listActiveToolEnds(userId) {
      return grants
        .filter((row) => row.userId === userId && row.access === "tool" && row.status === "active")
        .map((row) => row.endsAt)
        .filter((end): end is Date => end instanceof Date);
    },
    async hasCourseAccess(userId) {
      return grants.some((row) => row.userId === userId && row.access === "course" && row.status === "active");
    },
    async hasActiveToolAccess(userId, now) {
      return grants.some(
        (row) =>
          row.userId === userId &&
          row.access === "tool" &&
          row.status === "active" &&
          row.endsAt instanceof Date &&
          row.endsAt.getTime() > now.getTime(),
      );
    },
    async revokeByPaymentIntent(paymentIntentId, reason) {
      let count = 0;
      for (const row of grants) {
        if (row.paymentIntentId === paymentIntentId && row.status === "active") {
          row.status = "revoked";
          row.revokeReason = reason;
          count += 1;
        }
      }
      return count;
    },
    async revokeLicensesIfNoToolAccess(userId, now) {
      if (await this.hasActiveToolAccess(userId, now)) return;
      for (const license of licenses) {
        if (license.userId === userId && license.status === "active") license.status = "revoked";
      }
    },
    async ensureLicenseKey(userId) {
      if (licenses.some((row) => row.userId === userId && row.status === "active")) return;
      licenses.push({ userId, status: "active" });
    },
  };

  return { store, grants, customers, events, subscriptions, licenses };
}
