import { hasCourseAccess } from "@/lib/access";
import { getStripe } from "@/lib/billing/stripe";
import { allowFixtureSession } from "@/lib/flags";
import {
  checkoutConfigured,
  foundingCap,
  readStripePriceId,
  siteUrl,
  type CourseTier,
} from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { getViewer } from "@/lib/viewer";

export async function POST(request: Request) {
  if (allowFixtureSession()) {
    return Response.json({ error: "Checkout is off in the local preview." }, { status: 503 });
  }
  const viewer = await getViewer();
  if (!viewer) {
    return Response.json({ error: "Sign in first.", login: "/login?next=/pricing" }, { status: 401 });
  }
  if (!checkoutConfigured() || !isServiceRoleConfigured()) {
    return Response.json({ error: "Checkout is not configured yet." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { product?: string; expect?: string } | null;
  const product = body?.product;
  if (product !== "course" && product !== "tool_renewal") {
    return Response.json({ error: "Unknown product." }, { status: 400 });
  }
  const now = new Date();
  const ownsCourse = hasCourseAccess(viewer.grants, now);
  if (product === "course" && ownsCourse) {
    return Response.json({ error: "You already own the guide." }, { status: 409 });
  }
  if (product === "tool_renewal" && !ownsCourse) {
    return Response.json(
      { error: "Buy the guide first. The renewal does not include the lessons." },
      { status: 403 },
    );
  }

  let tier: CourseTier = "regular";
  if (product === "course") {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("claim_founding_slot", {
      p_user_id: viewer.id,
      p_cap: foundingCap(),
    });
    if (error) {
      console.error("founding slot", error.message);
      return Response.json({ error: "Could not check the founding price." }, { status: 500 });
    }
    tier = data === true ? "founding" : "regular";
    const expect = body?.expect;
    if ((expect === "founding" || expect === "regular") && expect !== tier) {
      return Response.json(
        { error: "The price changed while this page was open. Refresh pricing and try again." },
        { status: 409 },
      );
    }
  }

  const price = readStripePriceId(product === "course" ? tier : "renewal");
  if (!price) return Response.json({ error: "Stripe price is missing." }, { status: 503 });
  const purchase = product === "course" ? "course" : "tool_renewal";
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    client_reference_id: viewer.id,
    line_items: [{ price, quantity: 1 }],
    success_url: `${siteUrl()}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}/checkout/cancel`,
    metadata: { user_id: viewer.id, purchase },
    payment_intent_data: { metadata: { user_id: viewer.id, purchase } },
    ...(viewer.stripeCustomerId
      ? { customer: viewer.stripeCustomerId }
      : { customer_email: viewer.email, customer_creation: "always" as const }),
  });
  if (!session.url) return Response.json({ error: "Stripe did not return a checkout URL." }, { status: 502 });
  return Response.json({ url: session.url });
}
