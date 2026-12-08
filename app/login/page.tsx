import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";
import { safeNextPath } from "@/lib/paths";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Log in" };

async function LoginPanel({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <LoginForm
      next={safeNextPath(params.next)}
      configError={!isSupabaseConfigured() || params.error === "config"}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl text-teal">Log in</h1>
      <p className="mt-2 text-brown-soft">Email and password. The same account holds the course and the tool.</p>
      <div className="mt-6">
        <Suspense fallback={<p>Loading…</p>}>
          <LoginPanel searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
