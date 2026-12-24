import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import { applyStripeEvent } from "@/lib/billing/apply-event";
import { checkoutAmountDueCents, checkoutLineItems } from "@/lib/billing/checkout-session";
import type { StripeEventLike } from "@/lib/billing/types";
import { hasCourseAccess, hasToolAccess } from "@/lib/access";
import { addMonthsUtc } from "@/lib/dates";
import { PRICING } from "@/lib/pricing";
import { memoryStore, type StoredGrant } from "@/tests/memory-store";

const USER = "user-1";
const NOW = new Date("2026-06-01T12:00:00.000Z");
const PERIOD_END = Math.floor(addMonthsUtc(NOW, 12).getTime() / 1000);

function grantsOf(rows: StoredGrant[]) {
  return rows.map((row) => ({
    access: row.access,
    status: row.status,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
  }));
}

function checkout(
  id: string,
  purchase: "course" | "tool_renewal",
  paymentIntent: string,
  extra: Record<string, unknown> = {},
): StripeEventLike {
  return {
    id,
    type: "checkout.session.completed",
    data: {
      object: {
        id: `cs_${id}`,
        payment_status: "paid",
        client_reference_id: USER,
        customer: "cus_1",
        payment_intent: paymentIntent,
        subscription: "sub_1",
        current_period_end: PERIOD_END,
        metadata: { purchase, user_id: USER },
        ...extra,
      },
    },
  };
}

describe("checkout line items", () => {
  it("charges $197 upfront plus $100 annual so Year 1 totals $297", () => {
    const items = checkoutLineItems("course", {
      courseUpfront: "price_upfront",
      toolAnnual: "price_annual",
    });
    expect(items).toEqual([
      { price: "price_upfront", quantity: 1, amountCents: 19700, recurring: false },
      { price: "price_annual", quantity: 1, amountCents: 10000, recurring: true },
    ]);
    expect(checkoutAmountDueCents("course")).toBe(29700);
    expect(PRICING.yearOneCents).toBe(29700);
  });

  it("renews existing course owners with only the $100 annual tool price", () => {
    const items = checkoutLineItems("tool_renewal", {
      courseUpfront: "price_upfront",
      toolAnnual: "price_annual",
    });
    expect(items).toEqual([{ price: "price_annual", quantity: 1, amountCents: 10000, recurring: true }]);
    expect(checkoutAmountDueCents("tool_renewal")).toBe(10000);
  });
});

describe("stripe webhook effects", () => {
  it("a course purchase grants lifetime course access and 12 months of the tool", async () => {
    const { store, grants, customers, licenses } = memoryStore();
    const result = await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, {
      toolMonths: 12,
    });
    expect(result).toEqual({ ok: true, effect: "granted_course" });
    expect(customers.get(USER)).toBe("cus_1");
    expect(grants).toHaveLength(2);
    const course = grants.find((row) => row.access === "course");
    const tool = grants.find((row) => row.access === "tool");
    expect(course?.endsAt).toBeNull();
    expect(tool?.endsAt?.toISOString()).toBe(addMonthsUtc(NOW, 12).toISOString());
    expect(hasCourseAccess(grantsOf(grants), NOW)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), NOW)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), addMonthsUtc(NOW, 12))).toBe(false);
    expect(licenses).toEqual([{ userId: USER, status: "active" }]);
  });

  it("applies the same event once", async () => {
    const { store, grants } = memoryStore();
    const event = checkout("evt_once", "course", "pi_once");
    await applyStripeEvent(event, store, NOW, { toolMonths: 12 });
    const second = await applyStripeEvent(event, store, NOW, { toolMonths: 12 });
    expect(second).toEqual({ ok: true, effect: "duplicate" });
    expect(grants).toHaveLength(2);
  });

  it("invoice.paid extends the tool entitlement to the new period end", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const later = new Date("2027-06-01T12:00:00.000Z");
    const nextEnd = addMonthsUtc(later, 12);
    const result = await applyStripeEvent(
      {
        id: "evt_invoice",
        type: "invoice.paid",
        data: {
          object: {
            id: "in_renew",
            paid: true,
            status: "paid",
            customer: "cus_1",
            subscription: "sub_1",
            payment_intent: "pi_renew",
            period_end: Math.floor(nextEnd.getTime() / 1000),
            billing_reason: "subscription_cycle",
          },
        },
      },
      store,
      later,
      { toolMonths: 12 },
    );
    expect(result).toEqual({ ok: true, effect: "renewed_tool" });
    expect(hasCourseAccess(grantsOf(grants), later)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), later)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), nextEnd)).toBe(false);
    expect(grants.filter((row) => row.access === "course")).toHaveLength(1);
  });

  it("a lapsed course owner can re-subscribe without buying the course again", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const after = new Date("2027-08-01T12:00:00.000Z");
    const result = await applyStripeEvent(
      checkout("evt_renew", "tool_renewal", "pi_renew", {
        subscription: "sub_2",
        current_period_end: Math.floor(addMonthsUtc(after, 12).getTime() / 1000),
      }),
      store,
      after,
      { toolMonths: 12 },
    );
    expect(result).toEqual({ ok: true, effect: "granted_renewal" });
    expect(hasCourseAccess(grantsOf(grants), after)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), after)).toBe(true);
    expect(grants.filter((row) => row.access === "course")).toHaveLength(1);
  });

  it("customer.subscription.deleted records cancel without cutting paid time early", async () => {
    const { store, grants, subscriptions } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const result = await applyStripeEvent(
      {
        id: "evt_sub_deleted",
        type: "customer.subscription.deleted",
        data: {
          object: {
            id: "sub_1",
            customer: "cus_1",
            status: "canceled",
            cancel_at_period_end: true,
            current_period_end: PERIOD_END,
            metadata: { user_id: USER },
          },
        },
      },
      store,
      NOW,
      { toolMonths: 12 },
    );
    expect(result).toMatchObject({ ok: true, effect: "subscription_updated" });
    expect(subscriptions.get("sub_1")?.status).toBe("canceled");
    expect(hasToolAccess(grantsOf(grants), NOW)).toBe(true);
    expect(hasCourseAccess(grantsOf(grants), NOW)).toBe(true);
  });

  it("a full refund of the course revokes that payment", async () => {
    const { store, grants, licenses } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const refunded = await applyStripeEvent(
      {
        id: "evt_refund",
        type: "charge.refunded",
        data: {
          object: { payment_intent: "pi_course", customer: "cus_1", amount: 29700, amount_refunded: 29700 },
        },
      },
      store,
      NOW,
      { toolMonths: 12 },
    );
    expect(refunded.ok).toBe(true);
    if (refunded.ok) expect(refunded.effect).toBe("revoked");
    expect(hasCourseAccess(grantsOf(grants), NOW)).toBe(false);
    expect(hasToolAccess(grantsOf(grants), NOW)).toBe(false);
    expect(licenses[0]?.status).toBe("revoked");
  });

  it("a partial refund does not revoke access", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const result = await applyStripeEvent(
      {
        id: "evt_partial",
        type: "charge.refunded",
        data: { object: { payment_intent: "pi_course", amount: 29700, amount_refunded: 5000 } },
      },
      store,
      NOW,
      { toolMonths: 12 },
    );
    expect(result).toMatchObject({ ok: true, effect: "ignored", detail: "partial_refund" });
    expect(hasCourseAccess(grantsOf(grants), NOW)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), NOW)).toBe(true);
  });

  it("a dispute revokes the payment immediately", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const result = await applyStripeEvent(
      {
        id: "evt_dispute",
        type: "charge.dispute.created",
        data: { object: { payment_intent: "pi_course", customer: "cus_1" } },
      },
      store,
      NOW,
      { toolMonths: 12 },
    );
    expect(result).toMatchObject({ ok: true, effect: "revoked" });
    expect(hasCourseAccess(grantsOf(grants), NOW)).toBe(false);
    expect(hasToolAccess(grantsOf(grants), NOW)).toBe(false);
  });

  it("an unpaid checkout does not grant access", async () => {
    const { store, grants } = memoryStore();
    const event = checkout("evt_unpaid", "course", "pi_unpaid");
    event.data.object.payment_status = "unpaid";
    const result = await applyStripeEvent(event, store, NOW, { toolMonths: 12 });
    expect(result).toMatchObject({ ok: true, effect: "ignored", detail: "unpaid" });
    expect(grants).toHaveLength(0);
  });

  it("ignores a paid checkout that is not tied to a user", async () => {
    const { store, grants } = memoryStore();
    const event = checkout("evt_nouser", "course", "pi_nouser");
    delete event.data.object.client_reference_id;
    event.data.object.metadata = { purchase: "course" };
    const result = await applyStripeEvent(event, store, NOW, { toolMonths: 12 });
    expect(result).toMatchObject({ effect: "ignored", detail: "missing_user" });
    expect(grants).toHaveLength(0);
  });
});

describe("stripe signature", () => {
  it("accepts a signed payload and rejects a bad signature", () => {
    const secret = `whsec_${Buffer.from("makephotodayboring-test").toString("base64")}`;
    const payload = JSON.stringify({
      id: "evt_signed",
      object: "event",
      type: "checkout.session.completed",
      data: { object: { id: "cs_signed" } },
    });
    const stripe = new Stripe("sk_test_makephotodayboring");
    const header = Stripe.webhooks.generateTestHeaderString({ payload, secret });
    const event = stripe.webhooks.constructEvent(payload, header, secret);
    expect(event.id).toBe("evt_signed");
    expect(() => stripe.webhooks.constructEvent(payload, "t=1,v1=deadbeef", secret)).toThrow();
  });
});
