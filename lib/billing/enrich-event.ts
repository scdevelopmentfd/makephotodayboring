import type Stripe from "stripe";
import { readPeriodEnd } from "@/lib/billing/read-event";
import type { StripeEventLike } from "@/lib/billing/types";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export async function enrichStripeEvent(
  event: StripeEventLike,
  stripe: Stripe,
): Promise<StripeEventLike> {
  const object = { ...event.data.object };

  if (event.type === "checkout.session.completed") {
    const subscriptionId =
      typeof object.subscription === "string"
        ? object.subscription
        : asRecord(object.subscription)?.id;
    if (typeof subscriptionId === "string" && subscriptionId) {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      object.subscription = subscription as unknown as Record<string, unknown>;
      if (!object.current_period_end) {
        const end = readPeriodEnd(subscription as unknown as Record<string, unknown>);
        if (end) object.current_period_end = Math.floor(end.getTime() / 1000);
      }
    }
    if (!object.payment_intent && typeof object.invoice === "string") {
      const invoice = await stripe.invoices.retrieve(object.invoice);
      const invoiceRecord = invoice as unknown as Record<string, unknown>;
      if (invoiceRecord.payment_intent) object.payment_intent = invoiceRecord.payment_intent;
    }
  }

  if (event.type === "invoice.paid" && !readPeriodEnd(object) && typeof object.subscription === "string") {
    const subscription = await stripe.subscriptions.retrieve(object.subscription);
    const end = readPeriodEnd(subscription as unknown as Record<string, unknown>);
    if (end) object.period_end = Math.floor(end.getTime() / 1000);
  }

  return { ...event, data: { object } };
}
