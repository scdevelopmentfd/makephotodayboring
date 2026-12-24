import { hasCourseAccess, hasToolAccess } from "@/lib/access";
import { stripeCheckoutLineItems } from "@/lib/billing/checkout-session";
import { getStripe } from "@/lib/billing/stripe";
import { allowFixtureSession } from "@/lib/flags";
import { checkoutConfigured, readStripePriceId, siteUrl } from "@/lib/pricing";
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
  const body = (await request.json().catch(() => null)) as { product?: string } | null;
  const product = body?.product;
  if (product !== "course" && product !== "tool_renewal") {
    return Response.json({ error: "Unknown product." }, { status: 400 });
  }
  const now = new Date();
  const ownsCourse = hasCourseAccess(viewer.grants, now);
  const toolOpen = hasToolAccess(viewer.grants, now);
  if (product === "course" && ownsCourse) {
    return Response.json({ error: "You already own the guide." }, { status: 409 });
  }
  if (product === "tool_renewal" && !ownsCourse) {
    return Response.json(
      { error: "Buy the guide first. Tool renewal does not include the lessons." },
      { status: 403 },
    );
  }
  if (product === "tool_renewal" && toolOpen && viewer.subscriptionStatus === "active") {
    return Response.json(
      { error: "Tool access is already on. Manage billing from your account." },
      { status: 409 },
    );
  }

  const courseUpfront = readStripePriceId("course_upfront");
  const toolAnnual = readStripePriceId("tool_annual");
  if (!courseUpfront || !toolAnnual) {
    return Response.json({ error: "Stripe price is missing." }, { status: 503 });
  }
  const purchase = product === "course" ? "course" : "tool_renewal";
  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    client_reference_id: viewer.id,
    line_items: stripeCheckoutLineItems(purchase, { courseUpfront, toolAnnual }),
    success_url: `${siteUrl()}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}/checkout/cancel`,
    metadata: { user_id: viewer.id, purchase },
    subscription_data: { metadata: { user_id: viewer.id, purchase } },
    ...(viewer.stripeCustomerId
      ? { customer: viewer.stripeCustomerId }
      : { customer_email: viewer.email }),
  });
  if (!session.url) return Response.json({ error: "Stripe did not return a checkout URL." }, { status: 502 });
  return Response.json({ url: session.url });
}
