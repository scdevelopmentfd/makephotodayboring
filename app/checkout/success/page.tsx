import type { Metadata } from "next";
import Link from "next/link";
import { AccessPoller } from "@/components/access-poller";
import { btnPrimary } from "@/components/styles";

export const metadata: Metadata = { title: "You are in" };

export default function SuccessPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Payment received</p>
      <h1 className="mt-2 text-4xl text-teal">You are in.</h1>
      <p className="mt-4 text-lg leading-8">
        Stripe has the receipt. Access usually shows up within a minute, after the webhook writes it down. If
        you still need to confirm your email, do that, then come back to the dashboard.
      </p>
      <AccessPoller />
      <Link href="/dashboard" className={`${btnPrimary} mt-6`}>
        Go to the dashboard
      </Link>
    </div>
  );
}
