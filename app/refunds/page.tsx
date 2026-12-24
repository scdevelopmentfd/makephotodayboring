import type { Metadata } from "next";
import { legalEntity, PRICING } from "@/lib/pricing";

export const metadata: Metadata = { title: "Refunds" };

export default function RefundsPage() {
  const seller = legalEntity();
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Draft for review</p>
      <h1 className="text-4xl text-teal">Refunds</h1>
      <p>
        {seller} sells The Lazy Man&apos;s Guide to Volume Photography. You can ask for your money back within{" "}
        {PRICING.refundDays} days of the charge.
      </p>
      <p>
        A full refund turns off the access that payment bought. If you refund the original purchase, the
        course and the 12 months of the tools that came with it are revoked. If you refund only a later tool
        renewal, that extra year is revoked and the course stays. A partial refund does not turn access off.
      </p>
      <p>
        A card dispute is treated the same as a full refund for the payment it belongs to. If you win the
        dispute later, access is not switched back on by itself. Email the address on the site and ask.
      </p>
      <p>Stripe sends the receipt. This page is a placeholder until a lawyer reads it.</p>
    </article>
  );
}
