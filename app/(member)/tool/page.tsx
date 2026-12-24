import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PhotoDayAutomation } from "@photo-dad/photo-day-automation";
import { CheckoutButton } from "@/components/checkout-button";
import { btnPrimary } from "@/components/styles";
import { gateTool } from "@/lib/access";
import { formatUsd, checkoutConfigured, PRICING } from "@/lib/pricing";
import { toolConfig } from "@/lib/tool-config";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Photo Day Automation" };

export default async function ToolPage() {
  const viewer = await getViewer();
  const gate = gateTool({
    signedIn: Boolean(viewer),
    grants: viewer?.grants ?? [],
    now: new Date(),
    next: "/tool",
  });
  if (gate.kind === "login") redirect("/login?next=/tool");

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Included with the guide</p>
      <h1 className="mt-2 text-4xl text-teal">Photo Day Automation</h1>
      {gate.kind === "allow" ? (
        <div className="mt-6">
          <p className="mb-4">
            <Link href="/tools" className="font-extrabold text-teal">
              Back to tools
            </Link>
          </p>
          <PhotoDayAutomation config={toolConfig(false)} />
        </div>
      ) : null}
      {gate.kind === "renew-tool" ? (
        <section className="mt-6 rounded-3xl border border-brown/10 bg-paper p-6">
          <h2 className="text-2xl text-teal">Tool access has ended</h2>
          <p className="mt-3 leading-7">
            You still have the course and the downloads. Renew tool access for{" "}
            {formatUsd(PRICING.toolAnnualCents)} a year. You will not pay the course fee again.
          </p>
          {checkoutConfigured() ? (
            <div className="mt-5">
              <CheckoutButton
                product="tool_renewal"
                label={`${formatUsd(PRICING.toolAnnualCents)}/yr Renew Tool Access`}
              />
            </div>
          ) : (
            <p className="mt-4 text-sm font-bold">Renewal checkout is not configured in this environment.</p>
          )}
        </section>
      ) : null}
      {gate.kind === "buy-course" ? (
        <section className="mt-6 rounded-3xl border border-brown/10 bg-paper p-6">
          <h2 className="text-2xl text-teal">The tools come with the guide</h2>
          <p className="mt-3 leading-7">
            Year 1 is {formatUsd(PRICING.yearOneCents)}: lifetime lessons and 12 months of the tools. You can
            poke the public demo without an account.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link href="/pricing" className={btnPrimary}>
              See {formatUsd(PRICING.yearOneCents)} pricing
            </Link>
            <Link href="/demo" className="self-center font-extrabold text-teal">
              Open the demo
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
