import type { BillingStore, GrantDraft } from "@/lib/billing/types";

export type StoredGrant = GrantDraft & {
  status: "active" | "revoked";
  revokeReason?: string;
};

export function memoryStore() {
  const events = new Set<string>();
  const grants: StoredGrant[] = [];
  const customers = new Map<string, string>();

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
    async listActiveToolEnds(userId) {
      return grants
        .filter((row) => row.userId === userId && row.access === "tool" && row.status === "active")
        .map((row) => row.endsAt)
        .filter((end): end is Date => end instanceof Date);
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
  };

  return { store, grants, customers, events };
}
