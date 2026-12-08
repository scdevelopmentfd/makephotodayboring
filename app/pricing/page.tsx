import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckoutButton } from "@/components/checkout-button";
import { btnPrimary } from "@/components/styles";
import { hasCourseAccess } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import {
  checkoutConfigured,
  courseCents,
  formatUsd,
  foundingCap,
  PRICING,
  selectCourseTier,
  legalEntity,
} from "@/lib/pricing";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Lifetime course access and 12 months of Photo Day Automation. Tool renewal is a separate one-time payment.",
};

async function readSpots(): Promise<number | null> {
  if (!isServiceRoleConfigured()) return null;
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("founding_spots_taken");
  if (error || typeof data !== "number") return null;
  return data;
}

async function PricingOffer() {
  const [viewer, spots] = await Promise.all([getViewer(), readSpots()]);
  const cap = foundingCap();
  const tier = selectCourseTier(spots ?? 0, cap);
  const ownsCourse = viewer ? hasCourseAccess(viewer.grants, new Date()) : false;
  const ready = checkoutConfigured();
  const price = formatUsd(courseCents(tier));
  return (
    <div id="buy" className="grid gap-4 md:grid-cols-2">
      <article className="rounded-3xl border border-brown/10 bg-paper p-6">
        <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">The guide</p>
        <h2 className="mt-2 font-heading text-5xl text-teal">{price}</h2>
        <p className="mt-2 text-sm font-bold text-brown-soft">
          {tier === "founding"
            ? spots === null
              ? `Founding price for the first ${cap} buyers. The live count shows once Supabase is connected. Regular price is ${formatUsd(PRICING.courseRegularCents)}.`
              : `${Math.max(cap - spots, 0)} of ${cap} founding spots left. Regular price is ${formatUsd(PRICING.courseRegularCents)}.`
            : `Founding price is closed. The guide is ${formatUsd(PRICING.courseRegularCents)}.`}
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-7">
          <li>Lifetime access to the course and downloads</li>
          <li>12 months of Photo Day Automation</li>
          <li>14-day refund. A refund turns that access off</li>
        </ul>
        <div className="mt-6">
          {ownsCourse ? (
            <Link href="/dashboard" className={btnPrimary}>
              You own this. Go to the dashboard
            </Link>
          ) : viewer ? (
            ready ? (
              <CheckoutButton product="course" expect={tier} label={`Buy the guide for ${price}`} />
            ) : (
              <p className="text-sm font-bold">Stripe price IDs are not configured yet.</p>
            )
          ) : (
            <Link href="/signup?next=/pricing" className={btnPrimary}>
              Create an account to buy
            </Link>
          )}
        </div>
      </article>
      <article className="rounded-3xl border border-brown/10 bg-paper p-6">
        <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Tool renewal</p>
        <h2 className="mt-2 font-heading text-5xl text-teal">{formatUsd(PRICING.toolRenewalCents)}</h2>
        <p className="mt-2 leading-7">
          One payment. Another 12 months of the tool. Not a subscription, and it does not touch your course
          access. Only useful if you already own the guide.
        </p>
        <div className="mt-6">
          {!viewer ? (
            <Link href="/login?next=/pricing" className="font-extrabold text-teal">
              Log in to renew
            </Link>
          ) : !ownsCourse ? (
            <p className="font-bold">Buy the guide first. The renewal does not include the lessons.</p>
          ) : ready ? (
            <CheckoutButton
              product="tool_renewal"
              label={`Add 12 months for ${formatUsd(PRICING.toolRenewalCents)}`}
              tone="secondary"
            />
          ) : (
            <p className="text-sm font-bold">Stripe is not configured yet.</p>
          )}
        </div>
      </article>
    </div>
  );
}

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Pricing</p>
      <h1 className="mt-2 max-w-3xl text-4xl text-teal sm:text-5xl">One purchase. Then the tool, a year at a time.</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8">
        Charged by {legalEntity()}. Checkout shows the amount before you pay. The founding price is the first{" "}
        {foundingCap()} buyers. After that, the guide is {formatUsd(PRICING.courseRegularCents)}.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p>Checking founding spots…</p>}>
          <PricingOffer />
        </Suspense>
      </div>
    </div>
  );
}
