import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutButton } from "@/components/checkout-button";
import { LicenseKeyCard } from "@/components/license-key-card";
import { PortalButton } from "@/components/portal-button";
import { btnPrimary, btnSecondary } from "@/components/styles";
import { hasCourseAccess, hasToolAccess, toolEndsAt } from "@/lib/access";
import { formatLongDate } from "@/lib/dates";
import { getActiveLicense } from "@/lib/license/store";
import { checkoutConfigured, formatUsd, PRICING } from "@/lib/pricing";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { gatedDownloadPath, TOOLS_CATALOG } from "@/lib/tools-catalog";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Tools" };

export default async function ToolsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/tools");
  const now = new Date();
  const course = hasCourseAccess(viewer.grants, now);
  const tool = hasToolAccess(viewer.grants, now);
  const toolEnd = toolEndsAt(viewer.grants, now);
  const ready = checkoutConfigured();

  let licenseKey: string | null = null;
  let lastVerifiedAt: string | null = null;
  if (tool && isServiceRoleConfigured() && process.env.LICENSE_SIGNING_SECRET) {
    try {
      const license = await getActiveLicense(viewer.id);
      licenseKey = license?.licenseKey ?? null;
      lastVerifiedAt = license?.lastVerifiedAt ?? null;
    } catch {
      licenseKey = null;
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Feet Up tools</p>
      <h1 className="mt-2 text-4xl text-teal">Tools</h1>
      <p className="mt-3 max-w-2xl text-lg leading-8">
        The guide stays yours. Tool access renews at {formatUsd(PRICING.toolAnnualCents)} a year. Cancel
        anytime. Desktop apps check the database for that renewal.
      </p>

      <section className="mt-8 rounded-3xl border border-brown/10 bg-paper p-6">
        <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Tool access</p>
        {tool && toolEnd ? (
          <>
            <h2 className="mt-2 text-2xl text-teal">
              {viewer.cancelAtPeriodEnd ? "Ends" : "Renews"} {formatLongDate(toolEnd)}
            </h2>
            <p className="mt-3 leading-7">
              {viewer.cancelAtPeriodEnd
                ? "Auto-renewal is off. Access stays open through the paid date."
                : `Stripe bills ${formatUsd(PRICING.toolAnnualCents)} on that date unless you cancel.`}
              {viewer.subscriptionStatus ? ` Status: ${viewer.subscriptionStatus}.` : ""}
            </p>
          </>
        ) : course ? (
          <>
            <h2 className="mt-2 text-2xl text-teal">Tool access has lapsed</h2>
            <p className="mt-3 leading-7">
              The course and downloads stay. Renew tool access for {formatUsd(PRICING.toolAnnualCents)} a year.
              You will not pay the course fee again.
            </p>
            {ready ? (
              <div className="mt-5">
                <CheckoutButton
                  product="tool_renewal"
                  label={`${formatUsd(PRICING.toolAnnualCents)}/yr Renew Tool Access`}
                />
              </div>
            ) : (
              <p className="mt-4 text-sm font-bold">Renewal checkout is not configured in this environment.</p>
            )}
          </>
        ) : (
          <>
            <h2 className="mt-2 text-2xl text-teal">Tools come with the guide</h2>
            <p className="mt-3 leading-7">
              Year 1 is {formatUsd(PRICING.yearOneCents)}: lifetime course access and 12 months of every tool.
              After that, tools renew at {formatUsd(PRICING.toolAnnualCents)} a year.
            </p>
            <Link href="/pricing" className={`${btnPrimary} mt-5`}>
              See {formatUsd(PRICING.yearOneCents)} pricing
            </Link>
          </>
        )}
        <div className="mt-5">
          <PortalButton hasCustomer={Boolean(viewer.stripeCustomerId)} />
        </div>
      </section>

      {tool ? (
        <div className="mt-6">
          <LicenseKeyCard initialKey={licenseKey} lastVerifiedAt={lastVerifiedAt} />
        </div>
      ) : null}

      <section className="mt-8">
        <h2 className="text-2xl text-teal">Tools directory</h2>
        <ul className="mt-4 grid gap-4">
          {TOOLS_CATALOG.map((item) => (
            <li key={item.slug} className="rounded-3xl border border-brown/10 bg-paper p-5">
              <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">
                {item.platforms}
              </p>
              <h3 className="mt-1 text-2xl text-teal">{item.name}</h3>
              <p className="mt-2 leading-7">{item.summary}</p>
              <div className="mt-4">
                {item.kind === "web" && item.launchPath ? (
                  tool ? (
                    <Link href={item.launchPath} className={btnPrimary}>
                      Open {item.name}
                    </Link>
                  ) : (
                    <p className="text-sm font-bold">Renew tool access to launch this.</p>
                  )
                ) : tool ? (
                  <a href={gatedDownloadPath(item.slug)} className={btnSecondary}>
                    Download {item.name}
                  </a>
                ) : (
                  <p className="text-sm font-bold">Renew tool access to download this.</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
