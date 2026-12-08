"use client";

import { useState } from "react";
import { btnSecondary } from "@/components/styles";

export function MarkComplete({
  moduleSlug,
  lessonSlug,
  completed,
}: {
  moduleSlug: string;
  lessonSlug: string;
  completed: boolean;
}) {
  const [done, setDone] = useState(completed);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/progress", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ moduleSlug, lessonSlug, completed: !done }),
      });
      const data = (await response.json()) as { completed?: boolean; error?: string };
      if (!response.ok) {
        setError(data.error || "Could not save that.");
        setPending(false);
        return;
      }
      setDone(Boolean(data.completed));
    } catch {
      setError("Could not save that.");
    }
    setPending(false);
  }

  return (
    <div>
      <button type="button" className={btnSecondary} onClick={toggle} disabled={pending} aria-pressed={done}>
        {pending ? "Saving…" : done ? "Completed. Mark it open again" : "Mark this lesson complete"}
      </button>
      {error ? (
        <p className="mt-2 text-sm font-bold text-terracotta-deep" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
