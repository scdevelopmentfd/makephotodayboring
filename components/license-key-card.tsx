"use client";

import { useState } from "react";
import { btnSecondary } from "@/components/styles";

function maskKey(key: string): string {
  if (key.length < 8) return "MPDB-••••-••••-••••-••••";
  return `${key.slice(0, 9)}-••••-••••-${key.slice(-4)}`;
}

export function LicenseKeyCard({
  initialKey,
  lastVerifiedAt,
}: {
  initialKey: string | null;
  lastVerifiedAt: string | null;
}) {
  const [licenseKey, setLicenseKey] = useState(initialKey);
  const [revealed, setRevealed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function loadKey() {
    setPending(true);
    setError(null);
    const response = await fetch("/api/license/key");
    const data = (await response.json()) as { license_key?: string; error?: string };
    setPending(false);
    if (!response.ok || !data.license_key) {
      setError(data.error || "Could not load the license key.");
      return;
    }
    setLicenseKey(data.license_key);
  }

  async function rotate() {
    if (!window.confirm("Regenerate the license key? Desktop tools using the old key will stop verifying.")) {
      return;
    }
    setPending(true);
    setError(null);
    const response = await fetch("/api/license/key", { method: "POST" });
    const data = (await response.json()) as { license_key?: string; error?: string };
    setPending(false);
    if (!response.ok || !data.license_key) {
      setError(data.error || "Could not regenerate the license key.");
      return;
    }
    setLicenseKey(data.license_key);
    setRevealed(true);
  }

  async function copy() {
    if (!licenseKey) return;
    await navigator.clipboard.writeText(licenseKey);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section className="rounded-3xl border border-brown/10 bg-paper p-6">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Personal license key</p>
      <h2 className="mt-2 text-2xl text-teal">Desktop tools check this key</h2>
      <p className="mt-3 leading-7">
        RosterShot, JobFolders, LeagueClean, and RosterGrade verify this key against your tool renewal. Keep
        it private. Regenerating revokes the old key immediately.
      </p>
      <p className="mt-4 font-mono text-lg tracking-wide text-brown">
        {licenseKey ? (revealed ? licenseKey : maskKey(licenseKey)) : "No key on this account yet."}
      </p>
      {lastVerifiedAt ? (
        <p className="mt-2 text-sm text-brown-soft">Last verified {lastVerifiedAt.slice(0, 10)}.</p>
      ) : null}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        {licenseKey ? (
          <>
            <button type="button" className={btnSecondary} onClick={() => setRevealed((value) => !value)}>
              {revealed ? "Hide key" : "Reveal key"}
            </button>
            <button type="button" className={btnSecondary} onClick={copy}>
              {copied ? "Copied" : "Copy key"}
            </button>
          </>
        ) : (
          <button type="button" className={btnSecondary} onClick={loadKey} disabled={pending}>
            {pending ? "Loading…" : "Show license key"}
          </button>
        )}
        <button type="button" className={btnSecondary} onClick={rotate} disabled={pending}>
          {pending ? "Working…" : "Regenerate Key"}
        </button>
      </div>
      {error ? (
        <p className="mt-3 text-sm font-bold text-terracotta-deep" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
