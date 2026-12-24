import { addMonthsUtc } from "@/lib/dates";
import { PRICING } from "@/lib/pricing";
import {
  readCharge,
  readCheckoutSession,
  readDispute,
  readInvoice,
  readSubscription,
} from "@/lib/billing/read-event";
import type { ApplyResult, BillingStore, GrantDraft, StripeEventLike } from "@/lib/billing/types";

async function ignore(
  store: BillingStore,
  event: StripeEventLike,
  detail: string,
): Promise<ApplyResult> {
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "ignored", detail };
}

function toolEnd(periodEnd: Date | null, now: Date, toolMonths: number): Date {
  if (periodEnd && periodEnd.getTime() > now.getTime()) return periodEnd;
  return addMonthsUtc(now, toolMonths);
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
  if (event.type === "invoice.paid") {
    return applyInvoicePaid(event, store, now, options.toolMonths);
  }
  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    return applySubscriptionChange(event, store);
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
  if (!session.id) {
    return { ok: false, status: 500, error: "Paid Checkout session is missing ids" };
  }
  if (!session.paymentIntentId && !session.subscriptionId) {
    return { ok: false, status: 500, error: "Paid Checkout session is missing ids" };
  }
  if (session.customerId) await store.saveStripeCustomer(userId, session.customerId);
  if (session.subscriptionId) {
    await store.saveSubscription({
      userId,
      customerId: session.customerId,
      subscriptionId: session.subscriptionId,
      status: "active",
      cancelAtPeriodEnd: false,
      periodEnd: session.periodEnd,
    });
  }

  const endsAt = toolEnd(session.periodEnd, now, toolMonths);
  const base = {
    userId,
    sessionId: session.id,
    paymentIntentId: session.paymentIntentId ?? "",
    subscriptionId: session.subscriptionId,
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
    await store.upsertToolGrant({
      ...base,
      productSlug: PRICING.courseProductSlug,
      access: "tool",
      startsAt: now,
      endsAt,
    });
    await store.ensureLicenseKey(userId);
    await store.recordEvent(event.id, event.type);
    return { ok: true, effect: "granted_course" };
  }

  if (!(await store.hasCourseAccess(userId, now))) {
    return ignore(store, event, "renewal_without_course");
  }
  await store.upsertToolGrant({
    ...base,
    productSlug: PRICING.renewalProductSlug,
    access: "tool",
    startsAt: now,
    endsAt,
  });
  await store.ensureLicenseKey(userId);
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "granted_renewal" };
}

async function applyInvoicePaid(
  event: StripeEventLike,
  store: BillingStore,
  now: Date,
  toolMonths: number,
): Promise<ApplyResult> {
  const invoice = readInvoice(event.data.object);
  if (!invoice.paid && event.data.object.status !== "paid") {
    return ignore(store, event, "invoice_unpaid");
  }
  if (!invoice.subscriptionId && !invoice.customerId) {
    return ignore(store, event, "invoice_missing_subscription");
  }

  const userId =
    invoice.metadata.user_id ||
    (invoice.subscriptionId ? await store.findUserIdBySubscription(invoice.subscriptionId) : null) ||
    (invoice.customerId ? await store.findUserIdByCustomer(invoice.customerId) : null);
  if (!userId) return ignore(store, event, "invoice_missing_user");

  if (invoice.customerId) await store.saveStripeCustomer(userId, invoice.customerId);
  const endsAt = toolEnd(invoice.periodEnd, now, toolMonths);
  if (invoice.subscriptionId) {
    await store.saveSubscription({
      userId,
      customerId: invoice.customerId,
      subscriptionId: invoice.subscriptionId,
      status: "active",
      cancelAtPeriodEnd: false,
      periodEnd: endsAt,
    });
  }

  await store.upsertToolGrant({
    userId,
    productSlug: PRICING.renewalProductSlug,
    access: "tool",
    startsAt: now,
    endsAt,
    sessionId: invoice.id,
    paymentIntentId: invoice.paymentIntentId ?? "",
    subscriptionId: invoice.subscriptionId,
    source: "stripe",
  });
  if (invoice.paymentIntentId) {
    await store.attachPaymentIntent({
      userId,
      subscriptionId: invoice.subscriptionId,
      sessionId: invoice.id,
      paymentIntentId: invoice.paymentIntentId,
    });
  }
  await store.ensureLicenseKey(userId);
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "renewed_tool" };
}

async function applySubscriptionChange(
  event: StripeEventLike,
  store: BillingStore,
): Promise<ApplyResult> {
  const subscription = readSubscription(event.data.object);
  if (!subscription.id) return ignore(store, event, "subscription_missing_id");
  const userId =
    subscription.metadata.user_id ||
    (await store.findUserIdBySubscription(subscription.id)) ||
    (subscription.customerId ? await store.findUserIdByCustomer(subscription.customerId) : null);
  if (!userId) return ignore(store, event, "subscription_missing_user");

  const status =
    event.type === "customer.subscription.deleted" ? subscription.status || "canceled" : subscription.status;
  await store.saveSubscription({
    userId,
    customerId: subscription.customerId,
    subscriptionId: subscription.id,
    status: status || "canceled",
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd || event.type === "customer.subscription.deleted",
    periodEnd: subscription.periodEnd,
  });
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "subscription_updated", detail: status || "canceled" };
}

async function revokePayment(
  store: BillingStore,
  event: StripeEventLike,
  paymentIntentId: string,
  customerId: string | null,
  reason: string,
  now: Date,
): Promise<ApplyResult> {
  const count = await store.revokeByPaymentIntent(paymentIntentId, reason, now);
  const userId = customerId ? await store.findUserIdByCustomer(customerId) : null;
  if (userId) await store.revokeLicensesIfNoToolAccess(userId, now);
  await store.recordEvent(event.id, event.type);
  return { ok: true, effect: "revoked", detail: String(count) };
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
  return revokePayment(store, event, charge.paymentIntentId, charge.customerId, "refund", now);
}

async function applyDispute(
  event: StripeEventLike,
  store: BillingStore,
  now: Date,
): Promise<ApplyResult> {
  const dispute = readDispute(event.data.object);
  if (!dispute.paymentIntentId) return ignore(store, event, "dispute_missing_payment_intent");
  return revokePayment(store, event, dispute.paymentIntentId, dispute.customerId, "dispute", now);
}
