import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth-forms";
import { safeNextPath } from "@/lib/paths";

export const metadata: Metadata = { title: "Create an account" };

async function Panel({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  return <SignupForm next={safeNextPath(params.next, "/pricing")} />;
}

export default function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl text-teal">Create an account</h1>
      <p className="mt-2 text-brown-soft">You will buy as this person. I use the email for the receipt and the login.</p>
      <div className="mt-6">
        <Suspense fallback={<p>Loading…</p>}>
          <Panel searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
