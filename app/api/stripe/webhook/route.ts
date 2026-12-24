import { applyStripeEvent } from "@/lib/billing/apply-event";
import { enrichStripeEvent } from "@/lib/billing/enrich-event";
import { getStripe } from "@/lib/billing/stripe";
import { createSupabaseBillingStore } from "@/lib/billing/supabase-store";
import { toolAccessMonths } from "@/lib/pricing";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) {
    return Response.json({ error: "Missing webhook signature" }, { status: 400 });
  }
  if (!isServiceRoleConfigured() || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: "Billing is not configured" }, { status: 503 });
  }
  const payload = await request.text();
  try {
    getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }
  const parsed = JSON.parse(payload) as {
    id: string;
    type: string;
    data: { object: Record<string, unknown> };
  };
  try {
    const event = await enrichStripeEvent(parsed, getStripe());
    const result = await applyStripeEvent(event, createSupabaseBillingStore(), new Date(), {
      toolMonths: toolAccessMonths(),
    });
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
    console.info("stripe webhook", event.id, result.effect);
    return Response.json({ received: true, effect: result.effect });
  } catch (error) {
    console.error("stripe webhook failed", parsed.id, error instanceof Error ? error.message : "error");
    return Response.json({ error: "Webhook failed" }, { status: 500 });
  }
}
