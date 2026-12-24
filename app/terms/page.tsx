import type { Metadata } from "next";
import { legalEntity } from "@/lib/pricing";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Draft for review</p>
      <h1 className="text-4xl text-teal">Terms</h1>
      <p>
        These terms are a placeholder. The seller is {legalEntity()}. The product is The Lazy Man&apos;s Guide
        to Volume Photography: lifetime access to the course edition you bought, plus 12 months of the tools
        from that purchase.
      </p>
      <p>
        Starting in Year 2, tool access renews automatically at $100 a year until you cancel in the Stripe
        Customer Portal. Canceling does not take away paid time already billed. When the tool period ends,
        course pages and downloads stay available.
      </p>
      <p>
        The tool runs in your browser. You agree not to upload roster files to this website, because the
        website is not built to receive them. Card charges are handled by Stripe on the {legalEntity()}{" "}
        account. The statement descriptor is set on that Stripe account.
      </p>
      <p>The refund window is 14 days and is described on the refunds page. This draft is not legal advice.</p>
    </article>
  );
}
