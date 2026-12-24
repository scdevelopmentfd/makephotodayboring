export type PurchaseKind = "course" | "tool_renewal";

export type GrantDraft = {
  userId: string;
  productSlug: string;
  access: "course" | "tool";
  startsAt: Date;
  endsAt: Date | null;
  sessionId: string;
  paymentIntentId: string;
  subscriptionId?: string | null;
  source: "stripe" | "manual";
};

export type SubscriptionSnapshot = {
  userId?: string | null;
  customerId: string | null;
  subscriptionId: string;
  status: string;
  cancelAtPeriodEnd: boolean;
  periodEnd: Date | null;
};

export type BillingStore = {
  hasEvent(eventId: string): Promise<boolean>;
  recordEvent(eventId: string, type: string): Promise<"inserted" | "exists">;
  saveStripeCustomer(userId: string, customerId: string): Promise<void>;
  saveSubscription(snapshot: SubscriptionSnapshot): Promise<void>;
  findUserIdByCustomer(customerId: string): Promise<string | null>;
  findUserIdBySubscription(subscriptionId: string): Promise<string | null>;
  insertGrant(grant: GrantDraft): Promise<"inserted" | "exists">;
  upsertToolGrant(grant: GrantDraft): Promise<void>;
  attachPaymentIntent(input: {
    userId: string;
    subscriptionId: string | null;
    sessionId: string | null;
    paymentIntentId: string;
  }): Promise<void>;
  listActiveToolEnds(userId: string): Promise<Date[]>;
  hasCourseAccess(userId: string, now: Date): Promise<boolean>;
  hasActiveToolAccess(userId: string, now: Date): Promise<boolean>;
  revokeByPaymentIntent(paymentIntentId: string, reason: string, now: Date): Promise<number>;
  revokeLicensesIfNoToolAccess(userId: string, now: Date): Promise<void>;
  ensureLicenseKey(userId: string): Promise<void>;
};

export type StripeEventLike = {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
};

export type ApplyResult =
  | {
      ok: true;
      effect:
        | "duplicate"
        | "granted_course"
        | "granted_renewal"
        | "renewed_tool"
        | "subscription_updated"
        | "revoked"
        | "ignored";
      detail?: string;
    }
  | { ok: false; status: number; error: string };
