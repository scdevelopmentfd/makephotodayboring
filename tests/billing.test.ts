import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import { applyStripeEvent } from "@/lib/billing/apply-event";
import type { StripeEventLike } from "@/lib/billing/types";
import { hasCourseAccess, hasToolAccess } from "@/lib/access";
import { addMonthsUtc } from "@/lib/dates";
import { memoryStore, type StoredGrant } from "@/tests/memory-store";

const USER = "user-1";
const NOW = new Date("2026-06-01T12:00:00.000Z");

function grantsOf(rows: StoredGrant[]) {
  return rows.map((row) => ({
    access: row.access,
    status: row.status,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
  }));
}

function checkout(id: string, purchase: "course" | "tool_renewal", paymentIntent: string): StripeEventLike {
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
        metadata: { purchase, user_id: USER },
      },
    },
  };
}

describe("stripe webhook effects", () => {
  it("a course purchase grants lifetime course access and 12 months of the tool", async () => {
    const { store, grants, customers } = memoryStore();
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
  });

  it("applies the same event once", async () => {
    const { store, grants } = memoryStore();
    const event = checkout("evt_once", "course", "pi_once");
    await applyStripeEvent(event, store, NOW, { toolMonths: 12 });
    const second = await applyStripeEvent(event, store, NOW, { toolMonths: 12 });
    expect(second).toEqual({ ok: true, effect: "duplicate" });
    expect(grants).toHaveLength(2);
  });

  it("a renewal extends the tool from its current end and does not grant the course", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const later = new Date("2026-12-01T12:00:00.000Z");
    const result = await applyStripeEvent(checkout("evt_renew", "tool_renewal", "pi_renew"), store, later, {
      toolMonths: 12,
    });
    expect(result).toEqual({ ok: true, effect: "granted_renewal" });
    const renewal = grants.find((row) => row.paymentIntentId === "pi_renew");
    expect(renewal?.access).toBe("tool");
    expect(renewal?.startsAt.toISOString()).toBe("2027-06-01T12:00:00.000Z");
    expect(renewal?.endsAt?.toISOString()).toBe("2028-06-01T12:00:00.000Z");
    expect(hasCourseAccess(grantsOf(grants), new Date("2028-01-01T00:00:00.000Z"))).toBe(true);
    expect(hasToolAccess(grantsOf(grants), new Date("2028-01-01T00:00:00.000Z"))).toBe(true);
    expect(grants.filter((row) => row.access === "course")).toHaveLength(1);
  });

  it("a renewal after the tool lapses starts from now", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const after = new Date("2027-08-01T12:00:00.000Z");
    await applyStripeEvent(checkout("evt_renew", "tool_renewal", "pi_renew"), store, after, { toolMonths: 12 });
    const renewal = grants.find((row) => row.paymentIntentId === "pi_renew");
    expect(renewal?.startsAt.toISOString()).toBe(after.toISOString());
    expect(renewal?.endsAt?.toISOString()).toBe(addMonthsUtc(after, 12).toISOString());
    expect(hasCourseAccess(grantsOf(grants), after)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), after)).toBe(true);
  });

  it("a full refund of the course revokes that payment and leaves a later renewal", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const later = new Date("2026-12-01T12:00:00.000Z");
    await applyStripeEvent(checkout("evt_renew", "tool_renewal", "pi_renew"), store, later, { toolMonths: 12 });
    const refunded = await applyStripeEvent(
      {
        id: "evt_refund",
        type: "charge.refunded",
        data: { object: { payment_intent: "pi_course", amount: 19700, amount_refunded: 19700 } },
      },
      store,
      later,
      { toolMonths: 12 },
    );
    expect(refunded.ok).toBe(true);
    if (refunded.ok) expect(refunded.effect).toBe("revoked");
    const at = new Date("2027-08-01T00:00:00.000Z");
    expect(hasCourseAccess(grantsOf(grants), at)).toBe(false);
    expect(hasToolAccess(grantsOf(grants), at)).toBe(true);
    expect(grants.filter((row) => row.paymentIntentId === "pi_course" && row.status === "revoked")).toHaveLength(2);
  });

  it("a refund of only the renewal drops the extension and keeps the course", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const later = new Date("2026-12-01T12:00:00.000Z");
    await applyStripeEvent(checkout("evt_renew", "tool_renewal", "pi_renew"), store, later, { toolMonths: 12 });
    await applyStripeEvent(
      {
        id: "evt_refund_renew",
        type: "charge.refunded",
        data: { object: { payment_intent: "pi_renew", amount: 9900, amount_refunded: 9900 } },
      },
      store,
      later,
      { toolMonths: 12 },
    );
    const duringOriginal = new Date("2027-01-01T00:00:00.000Z");
    const duringExtension = new Date("2027-08-01T00:00:00.000Z");
    expect(hasCourseAccess(grantsOf(grants), duringExtension)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), duringOriginal)).toBe(true);
    expect(hasToolAccess(grantsOf(grants), duringExtension)).toBe(false);
  });

  it("a partial refund does not revoke access", async () => {
    const { store, grants } = memoryStore();
    await applyStripeEvent(checkout("evt_course", "course", "pi_course"), store, NOW, { toolMonths: 12 });
    const result = await applyStripeEvent(
      {
        id: "evt_partial",
        type: "charge.refunded",
        data: { object: { payment_intent: "pi_course", amount: 19700, amount_refunded: 5000 } },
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
        data: { object: { payment_intent: "pi_course" } },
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
