"use client";

import { useState } from "react";
import { btnSecondary } from "@/components/styles";

export function PortalButton({ hasCustomer }: { hasCustomer: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (!hasCustomer) {
    return <p className="text-sm">Receipts show up here after the first purchase clears.</p>;
  }
  async function openPortal() {
    setPending(true);
    setError(null);
    const response = await fetch("/api/portal", { method: "POST" });
    const data = (await response.json()) as { url?: string; error?: string };
    if (!response.ok || !data.url) {
      setError(data.error || "Could not open receipts.");
      setPending(false);
      return;
    }
    window.location.href = data.url;
  }
  return (
    <div>
      <button type="button" className={btnSecondary} onClick={openPortal} disabled={pending}>
        {pending ? "Opening receipts…" : "View receipts in Stripe"}
      </button>
      {error ? (
        <p className="mt-2 text-sm font-bold text-terracotta-deep" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
