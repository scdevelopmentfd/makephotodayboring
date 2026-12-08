export type PurchaseKind = "course" | "tool_renewal";

export type GrantDraft = {
  userId: string;
  productSlug: string;
  access: "course" | "tool";
  startsAt: Date;
  endsAt: Date | null;
  sessionId: string;
  paymentIntentId: string;
  source: "stripe" | "manual";
};

export type BillingStore = {
  hasEvent(eventId: string): Promise<boolean>;
  recordEvent(eventId: string, type: string): Promise<"inserted" | "exists">;
  saveStripeCustomer(userId: string, customerId: string): Promise<void>;
  insertGrant(grant: GrantDraft): Promise<"inserted" | "exists">;
  listActiveToolEnds(userId: string): Promise<Date[]>;
  revokeByPaymentIntent(paymentIntentId: string, reason: string, now: Date): Promise<number>;
};

export type StripeEventLike = {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
};

export type ApplyResult =
  | { ok: true; effect: "duplicate" | "granted_course" | "granted_renewal" | "revoked" | "ignored"; detail?: string }
  | { ok: false; status: number; error: string };
