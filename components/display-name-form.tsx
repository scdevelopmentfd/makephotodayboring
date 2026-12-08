"use client";

import { useActionState } from "react";
import { updateDisplayName, type FormState } from "@/app/auth/actions";
import { btnSecondary, fieldClass } from "@/components/styles";

const empty: FormState = { error: "", ok: "" };

export function DisplayNameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateDisplayName, empty);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-extrabold" htmlFor="displayName">
        Name on the dashboard
        <input id="displayName" name="displayName" type="text" defaultValue={name} className={fieldClass} />
      </label>
      {state.error ? (
        <p className="text-sm font-bold text-terracotta-deep" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.ok ? <p className="text-sm font-bold text-teal">{state.ok}</p> : null}
      <button className={btnSecondary} type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save name"}
      </button>
    </form>
  );
}
