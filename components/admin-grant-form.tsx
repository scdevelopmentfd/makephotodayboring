"use client";

import { useActionState } from "react";
import { grantAccess, type AdminState } from "@/app/(member)/admin/actions";
import { btnPrimary, fieldClass } from "@/components/styles";

const empty: AdminState = { error: "", ok: "" };

export function AdminGrantForm() {
  const [state, action, pending] = useActionState(grantAccess, empty);
  return (
    <form action={action} className="space-y-4 rounded-3xl border border-brown/10 bg-paper p-5">
      <label className="block text-sm font-extrabold" htmlFor="email">
        Account email
        <input id="email" name="email" type="email" required className={fieldClass} />
      </label>
      <fieldset>
        <legend className="text-sm font-extrabold">Action</legend>
        <label className="mt-2 flex gap-2">
          <input type="radio" name="kind" value="course" defaultChecked />
          Grant the guide and 12 months of the tool
        </label>
        <label className="mt-2 flex gap-2">
          <input type="radio" name="kind" value="tool" />
          Add 12 months of the tool only
        </label>
        <label className="mt-2 flex gap-2">
          <input type="radio" name="kind" value="revoke" />
          Revoke everything active
        </label>
      </fieldset>
      {state.error ? (
        <p className="text-sm font-bold text-terracotta-deep" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.ok ? <p className="text-sm font-bold text-teal">{state.ok}</p> : null}
      <button className={btnPrimary} type="submit" disabled={pending}>
        {pending ? "Saving…" : "Apply"}
      </button>
    </form>
  );
}
