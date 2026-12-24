"use client";

import { useState } from "react";
import { btnSecondary } from "@/components/styles";

export function PortalButton({
  hasCustomer,
  label = "Manage Billing / Renewal",
}: {
  hasCustomer: boolean;
  label?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (!hasCustomer) {
    return <p className="text-sm">Billing shows up here after the first purchase clears.</p>;
  }
  async function openPortal() {
    setPending(true);
    setError(null);
    const response = await fetch("/api/stripe/portal", { method: "POST" });
    const data = (await response.json()) as { url?: string; error?: string };
    if (!response.ok || !data.url) {
      setError(data.error || "Could not open billing.");
      setPending(false);
      return;
    }
    window.location.href = data.url;
  }
  return (
    <div>
      <button type="button" className={btnSecondary} onClick={openPortal} disabled={pending}>
        {pending ? "Opening billing…" : label}
      </button>
      {error ? (
        <p className="mt-2 text-sm font-bold text-terracotta-deep" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
