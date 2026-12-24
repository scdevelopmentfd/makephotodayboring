import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckoutButton } from "@/components/checkout-button";
import { btnPrimary } from "@/components/styles";
import { hasCourseAccess, hasToolAccess } from "@/lib/access";
import { checkoutConfigured, formatUsd, legalEntity, PRICING } from "@/lib/pricing";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Year 1 is $297: lifetime course access and 12 months of the tools. Tools renew at $100/year.",
};

async function PricingOffer() {
  const viewer = await getViewer();
  const now = new Date();
  const ownsCourse = viewer ? hasCourseAccess(viewer.grants, now) : false;
  const toolOpen = viewer ? hasToolAccess(viewer.grants, now) : false;
  const ready = checkoutConfigured();
  const yearOne = formatUsd(PRICING.yearOneCents);
  const annual = formatUsd(PRICING.toolAnnualCents);

  return (
    <div id="buy" className="grid gap-4 md:grid-cols-2">
      <article className="rounded-3xl border border-brown/10 bg-paper p-6">
        <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Year 1</p>
        <h2 className="mt-2 font-heading text-5xl text-teal">{yearOne}</h2>
        <p className="mt-2 text-sm font-bold text-brown-soft">
          Lifetime course access and 12 months of full tool access. Then {annual}/year.
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-7">
          <li>Lifetime access to the course and downloads</li>
          <li>12 months of Photo Day Automation and the desktop tools</li>
          <li>Auto-renews at {annual}/year starting Year 2. Cancel anytime</li>
          <li>14-day refund. A refund turns that access off</li>
        </ul>
        <div className="mt-6">
          {ownsCourse ? (
            <Link href="/dashboard" className={btnPrimary}>
              You own this. Go to the dashboard
            </Link>
          ) : viewer ? (
            ready ? (
              <CheckoutButton product="course" label={`Buy Year 1 for ${yearOne}`} />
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
        <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Year 2+</p>
        <h2 className="mt-2 font-heading text-5xl text-teal">{annual}</h2>
        <p className="mt-2 leading-7">
          Automatic yearly renewal for continued tool access. Course access stays lifetime even if you
          cancel. Existing course owners whose tool year lapsed can renew here without paying the course
          fee again.
        </p>
        <div className="mt-6">
          {!viewer ? (
            <Link href="/login?next=/pricing" className="font-extrabold text-teal">
              Log in to renew
            </Link>
          ) : !ownsCourse ? (
            <p className="font-bold">Buy the guide first. Renewal does not include the lessons.</p>
          ) : toolOpen ? (
            <Link href="/tools" className="font-extrabold text-teal">
              Tool access is on. Manage billing
            </Link>
          ) : ready ? (
            <CheckoutButton
              product="tool_renewal"
              label={`${annual}/yr Renew Tool Access`}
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
  const yearOne = formatUsd(PRICING.yearOneCents);
  const annual = formatUsd(PRICING.toolAnnualCents);
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Pricing</p>
      <h1 className="mt-2 max-w-3xl text-4xl text-teal sm:text-5xl">
        {yearOne} the first year. Then {annual} a year for the tools.
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-8">
        Charged by {legalEntity()}. Checkout shows the amount before you pay. Year 1 is {yearOne}: lifetime
        access to the course, plus 12 months of every tool. Starting in Year 2, Stripe renews tool access at{" "}
        {annual} a year. Cancel anytime. The course stays yours if the tool renewal lapses.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p>Checking your account…</p>}>
          <PricingOffer />
        </Suspense>
      </div>
    </div>
  );
}
