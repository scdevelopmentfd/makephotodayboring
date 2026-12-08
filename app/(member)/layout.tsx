import { Suspense } from "react";

export const instant = false;

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-lg">Loading your guide…</p>}>
      {children}
    </Suspense>
  );
}
