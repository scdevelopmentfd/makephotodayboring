import Link from "next/link";
import { CheckoutButton } from "@/components/checkout-button";
import { btnCream, btnPrimary } from "@/components/styles";
import type { CourseModule } from "@/lib/content/types";
import { lessonHref } from "@/lib/paths";
import { formatUsd, PRICING } from "@/lib/pricing";

export function DashboardView({
  name,
  done,
  total,
  resume,
  modules,
  course,
  tool,
  toolUntil,
  checkoutReady,
}: {
  name: string;
  done: number;
  total: number;
  resume: { href: string; title: string } | null;
  modules: Array<CourseModule & { done: number }>;
  course: boolean;
  tool: boolean;
  toolUntil: string | null;
  checkoutReady: boolean;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Your guide</p>
      <h1 className="mt-2 text-4xl text-teal sm:text-5xl">Welcome back, {name}.</h1>
      <p className="mt-3 max-w-2xl text-lg leading-7">
        {done} of {total} lessons finished. The course stays yours. The tools renew each year.
      </p>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-3xl border border-brown/10 bg-paper p-6">
          <h2 className="text-2xl text-teal">Course progress</h2>
          <div
            className="mt-4 h-3 overflow-hidden rounded-full bg-cream-deep"
            role="progressbar"
            aria-valuenow={done}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label="Lessons completed"
          >
            <div className="h-full rounded-full bg-teal" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm font-extrabold">{pct}% · {done} finished, {total - done} still open</p>
          {resume ? (
            <Link href={resume.href} className={`${btnPrimary} mt-5`}>
              Continue: {resume.title}
            </Link>
          ) : (
            <p className="mt-5 font-extrabold text-teal">You have marked every lesson complete.</p>
          )}
          <ul className="mt-6 space-y-3">
            {modules.map((mod) => (
              <li key={mod.slug} className="flex items-start justify-between gap-4 border-t border-brown/10 pt-3">
                <div>
                  <p className="font-extrabold text-teal">
                    {mod.position}. {mod.title}
                  </p>
                  <p className="text-sm">{mod.done} of {mod.lessons.length} lessons</p>
                </div>
                <Link href={`/course#${mod.slug}`} className="text-sm font-extrabold text-teal">
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl bg-teal p-6 text-cream">
          <h2 className="text-2xl">Tools</h2>
          {tool ? (
            <>
              <p className="mt-3 leading-7">Open until {toolUntil}. Rosters stay on your computer.</p>
              <Link href="/tools" className={`${btnCream} mt-5`}>
                Open the tools hub
              </Link>
            </>
          ) : course ? (
            <>
              <p className="mt-3 leading-7">
                Your tool year has ended. The lessons and downloads are still here. Renew tool access for{" "}
                {formatUsd(PRICING.toolAnnualCents)} a year.
              </p>
              {checkoutReady ? (
                <div className="mt-5">
                  <CheckoutButton
                    product="tool_renewal"
                    label={`${formatUsd(PRICING.toolAnnualCents)}/yr Renew Tool Access`}
                    tone="cream"
                  />
                </div>
              ) : (
                <p className="mt-4 text-sm">Renewal checkout is not configured in this environment.</p>
              )}
            </>
          ) : (
            <>
              <p className="mt-3 leading-7">The tools come with the guide for the first 12 months.</p>
              <Link href="/pricing" className={`${btnCream} mt-5`}>
                See pricing
              </Link>
            </>
          )}
        </section>
      </div>

      {course ? (
        <p className="mt-6 text-sm">
          Jump back into{" "}
          <Link className="font-extrabold text-teal" href={lessonHref("prep-that-prevents-chaos", "start-with-clean-data")}>
            the free lesson
          </Link>{" "}
          any time. It counts toward the {total}.
        </p>
      ) : null}
    </div>
  );
}
