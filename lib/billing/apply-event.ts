import { toolWindow } from "@/lib/dates";
import { PRICING } from "@/lib/pricing";
import { readCharge, readCheckoutSession, readDispute } from "@/lib/billing/read-event";
import type { ApplyResult, BillingStore, GrantDraft, StripeEventLike } from "@/lib/billing/types";

async function ignore(
  store: BillingStore,
  event: StripeEventLike,
  detail: string,
): Promise<ApplyResult> {
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "ignored", detail };
}

export async function applyStripeEvent(
  event: StripeEventLike,
  store: BillingStore,
  now: Date,
  options: { toolMonths: number },
): Promise<ApplyResult> {
  if (!event.id) return { ok: false, status: 400, error: "Event has no id" };
  if (await store.hasEvent(event.id)) return { ok: true, effect: "duplicate" };

  if (event.type === "checkout.session.completed") {
    return applyCheckout(event, store, now, options.toolMonths);
  }
  if (event.type === "charge.refunded") {
    return applyRefund(event, store, now);
  }
  if (event.type === "charge.dispute.created") {
    return applyDispute(event, store, now);
  }
  return ignore(store, event, event.type);
}

async function applyCheckout(
  event: StripeEventLike,
  store: BillingStore,
  now: Date,
  toolMonths: number,
): Promise<ApplyResult> {
  const session = readCheckoutSession(event.data.object);
  if (session.paymentStatus !== "paid") return ignore(store, event, "unpaid");

  const userId = session.clientReferenceId || session.metadata.user_id || null;
  const purchase = session.metadata.purchase;
  if (!userId) return ignore(store, event, "missing_user");
  if (purchase !== "course" && purchase !== "tool_renewal") {
    return ignore(store, event, "unknown_purchase");
  }
  if (!session.paymentIntentId || !session.id) {
    return { ok: false, status: 500, error: "Paid Checkout session is missing ids" };
  }
  if (session.customerId) await store.saveStripeCustomer(userId, session.customerId);

  const base = {
    userId,
    sessionId: session.id,
    paymentIntentId: session.paymentIntentId,
    source: "stripe" as const,
  };

  if (purchase === "course") {
    const courseGrant: GrantDraft = {
      ...base,
      productSlug: PRICING.courseProductSlug,
      access: "course",
      startsAt: now,
      endsAt: null,
    };
    await store.insertGrant(courseGrant);
    const window = toolWindow(await store.listActiveToolEnds(userId), now, toolMonths);
    await store.insertGrant({
      ...base,
      productSlug: PRICING.courseProductSlug,
      access: "tool",
      startsAt: window.startsAt,
      endsAt: window.endsAt,
    });
    await store.recordEvent(event.id, event.type);
    return { ok: true, effect: "granted_course" };
  }

  const window = toolWindow(await store.listActiveToolEnds(userId), now, toolMonths);
  await store.insertGrant({
    ...base,
    productSlug: PRICING.renewalProductSlug,
    access: "tool",
    startsAt: window.startsAt,
    endsAt: window.endsAt,
  });
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "granted_renewal" };
}

async function applyRefund(
  event: StripeEventLike,
  store: BillingStore,
  now: Date,
): Promise<ApplyResult> {
  const charge = readCharge(event.data.object);
  if (!charge.paymentIntentId) return ignore(store, event, "refund_missing_payment_intent");
  const fullyRefunded = charge.amount > 0 && charge.amountRefunded >= charge.amount;
  if (!fullyRefunded) return ignore(store, event, "partial_refund");
  const count = await store.revokeByPaymentIntent(charge.paymentIntentId, "refund", now);
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "revoked", detail: String(count) };
}

async function applyDispute(
  event: StripeEventLike,
  store: BillingStore,
  now: Date,
): Promise<ApplyResult> {
  const dispute = readDispute(event.data.object);
  if (!dispute.paymentIntentId) return ignore(store, event, "dispute_missing_payment_intent");
  const count = await store.revokeByPaymentIntent(dispute.paymentIntentId, "dispute", now);
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "revoked", detail: String(count) };
}
