import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import { DisplayNameForm } from "@/components/display-name-form";
import { btnSecondary } from "@/components/styles";
import { hasCourseAccess, hasToolAccess, toolEndsAt } from "@/lib/access";
import { formatLongDate } from "@/lib/dates";
import { formatUsd, PRICING } from "@/lib/pricing";
import { getViewer } from "@/lib/viewer";
import { PortalButton } from "@/components/portal-button";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/account");
  const now = new Date();
  const course = hasCourseAccess(viewer.grants, now);
  const tool = hasToolAccess(viewer.grants, now);
  const toolEnd = toolEndsAt(viewer.grants, now);
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-4xl text-teal">Account</h1>
      <p className="mt-2 text-brown-soft">{viewer.email}</p>
      <dl className="mt-6 space-y-3 rounded-3xl border border-brown/10 bg-paper p-5">
        <div>
          <dt className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Guide</dt>
          <dd className="text-lg">{course ? "Lifetime access is on." : "No course purchase on this account."}</dd>
        </div>
        <div>
          <dt className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Tools</dt>
          <dd className="text-lg">
            {tool && toolEnd
              ? viewer.cancelAtPeriodEnd
                ? `Open until ${formatLongDate(toolEnd)}. Auto-renewal is off.`
                : `Renews ${formatLongDate(toolEnd)} at ${formatUsd(PRICING.toolAnnualCents)}.`
              : course
                ? "Tool access has ended. Renew from the tools hub."
                : "Comes with the guide for 12 months."}
          </dd>
        </div>
      </dl>
      <div className="mt-8">
        <DisplayNameForm name={viewer.displayName || ""} />
      </div>
      <div className="mt-8 flex flex-col gap-3">
        <Link href="/tools" className="font-extrabold text-teal">
          Open the tools hub
        </Link>
        <PortalButton hasCustomer={Boolean(viewer.stripeCustomerId)} />
        <Link href="/reset" className="font-extrabold text-teal">
          Email me a password reset
        </Link>
        <form action={signOut}>
          <button className={btnSecondary} type="submit">
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}
