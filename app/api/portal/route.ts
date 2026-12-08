import { getStripe } from "@/lib/billing/stripe";
import { siteUrl } from "@/lib/pricing";
import { getViewer } from "@/lib/viewer";

export async function POST() {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!viewer.stripeCustomerId || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: "Receipts show up after the first purchase." }, { status: 404 });
  }
  const portal = await getStripe().billingPortal.sessions.create({
    customer: viewer.stripeCustomerId,
    return_url: `${siteUrl()}/account`,
  });
  return Response.json({ url: portal.url });
}
