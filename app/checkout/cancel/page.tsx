import type { Metadata } from "next";
import Link from "next/link";
import { btnPrimary } from "@/components/styles";

export const metadata: Metadata = { title: "Checkout canceled" };

export default function CancelPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-4xl text-teal">No charge.</h1>
      <p className="mt-4 text-lg leading-8">
        You left checkout before paying. Nothing was granted. The founding spot, if one was held for you,
        expires on its own in under an hour.
      </p>
      <Link href="/pricing" className={`${btnPrimary} mt-6`}>
        Back to pricing
      </Link>
    </div>
  );
}
