"use client";

import { useEffect, useState } from "react";

type Status = { course: boolean; tool: boolean; toolEndsAt: string | null };

export function AccessPoller() {
  const [status, setStatus] = useState<Status | null>(null);
  const [note, setNote] = useState("Checking access…");

  useEffect(() => {
    let stopped = false;
    let tries = 0;
    async function tick() {
      tries += 1;
      const response = await fetch("/api/entitlement");
      if (stopped) return;
      if (response.status === 401) {
        setNote("Log in with the same email you used at checkout to see the guide.");
        return;
      }
      if (!response.ok) {
        setNote("Still waiting on the purchase record.");
        if (tries < 6) window.setTimeout(tick, 2000);
        return;
      }
      const data = (await response.json()) as Status;
      setStatus(data);
      if (data.course || data.tool) {
        setNote(data.course ? "Course access is on." : "Tool access is on.");
        return;
      }
      setNote("Payment is in. Access has not landed yet.");
      if (tries < 6) window.setTimeout(tick, 2000);
    }
    void tick();
    return () => {
      stopped = true;
    };
  }, []);

  return (
    <p className="mt-4 font-bold text-teal" role="status">
      {note}
      {status?.toolEndsAt ? ` Tool through ${status.toolEndsAt.slice(0, 10)}.` : ""}
    </p>
  );
}
