import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminGrantForm } from "@/components/admin-grant-form";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Admin" };

type Row = {
  id: string;
  access: string;
  status: string;
  source: string;
  ends_at: string | null;
  created_at: string;
  profiles: { email: string } | { email: string }[] | null;
};

function emailOf(row: Row): string {
  if (!row.profiles) return "unknown";
  if (Array.isArray(row.profiles)) return row.profiles[0]?.email ?? "unknown";
  return row.profiles.email;
}

export default async function AdminPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/admin");
  if (!viewer.isAdmin) notFound();
  let rows: Row[] = [];
  if (isServiceRoleConfigured()) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("entitlements")
      .select("id, access, status, source, ends_at, created_at, profiles(email)")
      .order("created_at", { ascending: false })
      .limit(30);
    rows = (data ?? []) as Row[];
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-4xl text-teal">Admin</h1>
      <p className="mt-3 leading-7">
        Lessons are markdown files in <code>content/course</code>. This page only grants and revokes access.
        Promote yourself with SQL after you sign up:{" "}
        <code>update public.profiles set is_admin = true where email = &apos;you@example.com&apos;;</code>
      </p>
      <div className="mt-6">
        <AdminGrantForm />
      </div>
      <h2 className="mt-10 text-2xl text-teal">Recent entitlements</h2>
      <ul className="mt-4 space-y-2 text-sm">
        {rows.length === 0 ? <li>None yet, or the service role key is not set.</li> : null}
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-brown/10 bg-paper px-4 py-3">
            <span className="font-extrabold">{emailOf(row)}</span> · {row.access} · {row.status} · {row.source}
            {row.ends_at ? ` · ends ${row.ends_at.slice(0, 10)}` : " · lifetime"}
          </li>
        ))}
      </ul>
    </div>
  );
}
