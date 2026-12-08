import Link from "next/link";
import { legalEntity } from "@/lib/pricing";

export function SiteFooter() {
  const seller = legalEntity();
  return (
    <footer className="mt-auto border-t border-brown/10 bg-teal text-cream">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2">
        <div>
          <p className="font-heading text-2xl">The Lazy Man&apos;s Guide</p>
          <p className="mt-1 text-sm font-extrabold text-mustard">by Photo Dad</p>
          <p className="mt-4 max-w-sm text-sm leading-6 text-cream/90">
            Work smarter. Automate the repetitive stuff. Make photo day boring.
          </p>
          <p className="mt-4 text-sm leading-6">
            Sold by {seller}. Canonsburg, PA.
          </p>
        </div>
        <div className="flex flex-col gap-2 text-sm font-extrabold sm:items-end">
          <Link href="/course">Syllabus</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/demo">Tool demo</Link>
          <Link href="/refunds">Refunds</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <p className="mt-4 max-w-xs text-right font-semibold text-cream/80 sm:text-right">
            Roster files stay on your computer. This site never uploads them.
          </p>
        </div>
      </div>
    </footer>
  );
}
