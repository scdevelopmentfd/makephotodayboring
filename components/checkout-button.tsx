"use client";

import { useState } from "react";
import { btnCream, btnPrimary, btnSecondary } from "@/components/styles";

export function CheckoutButton({
  product,
  expect,
  label,
  tone = "primary",
}: {
  product: "course" | "tool_renewal";
  expect?: "founding" | "regular";
  label: string;
  tone?: "primary" | "secondary" | "cream";
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function start() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product, expect }),
      });
      const data = (await response.json()) as { url?: string; error?: string; login?: string };
      if (response.status === 401 && data.login) {
        window.location.href = data.login;
        return;
      }
      if (!response.ok || !data.url) {
        setError(data.error || "Checkout did not start.");
        setPending(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Checkout did not start.");
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className={tone === "cream" ? btnCream : tone === "primary" ? btnPrimary : btnSecondary}
        onClick={start}
        disabled={pending}
      >
        {pending ? "Opening checkout…" : label}
      </button>
      {error ? (
        <p className="mt-3 text-sm font-bold text-terracotta-deep" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
