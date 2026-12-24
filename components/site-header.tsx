import Link from "next/link";
import { Suspense } from "react";
import { Wordmark } from "@/components/logo";
import { btnPrimary } from "@/components/styles";
import { getViewer } from "@/lib/viewer";

const links = [
  { href: "/course", label: "The guide" },
  { href: "/pricing", label: "Pricing" },
  { href: "/learn/prep-that-prevents-chaos/start-with-clean-data", label: "Free lesson" },
  { href: "/demo", label: "Tool demo" },
];

function NavLinks({ className }: { className: string }) {
  return (
    <nav className={className} aria-label="Primary">
      {links.map((link) => (
        <Link key={link.href} href={link.href} className="font-extrabold text-teal hover:text-terracotta-deep">
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

async function HeaderAuth() {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <Link href="/login" className={btnPrimary}>
        Log in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <Link href="/dashboard" className="font-extrabold text-teal">
        Dashboard
      </Link>
      <Link href="/tools" className="font-extrabold text-teal">
        Tools
      </Link>
      <Link href="/account" className="hidden font-extrabold text-brown-soft sm:inline">
        Account
      </Link>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-brown/10 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4">
        <Link href="/" className="min-w-0">
          <Wordmark compact />
        </Link>
        <NavLinks className="ml-auto hidden items-center gap-5 md:flex" />
        <div className="ml-auto md:ml-0">
          <Suspense fallback={<span className="inline-block h-12 w-24" />}>
            <HeaderAuth />
          </Suspense>
        </div>
        <details className="relative md:hidden">
          <summary className="rounded-full border border-teal px-3 py-2 text-sm font-extrabold text-teal">
            Menu
          </summary>
          <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-brown/10 bg-paper p-3 shadow-lg">
            <NavLinks className="flex flex-col gap-3" />
          </div>
        </details>
      </div>
    </header>
  );
}
