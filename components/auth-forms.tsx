"use client";

import { useActionState } from "react";
import Link from "next/link";
import { btnPrimary, fieldClass } from "@/components/styles";
import {
  sendReset,
  signIn,
  signUp,
  updatePassword,
  type FormState,
} from "@/app/auth/actions";

const empty: FormState = { error: "", ok: "" };

function Message({ state }: { state: FormState }) {
  return (
    <>
      {state.error ? (
        <p className="text-sm font-bold text-terracotta-deep" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.ok ? <p className="text-sm font-bold text-teal">{state.ok}</p> : null}
    </>
  );
}

export function LoginForm({ next, configError }: { next: string; configError: boolean }) {
  const [state, action, pending] = useActionState(signIn, empty);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {configError ? (
        <p className="rounded-2xl bg-mustard/40 px-4 py-3 text-sm font-bold" role="status">
          Accounts are not connected yet. The form is here so you can see it. Add the Supabase keys in
          .env.example before it will sign anyone in.
        </p>
      ) : null}
      <label className="block text-sm font-extrabold" htmlFor="email">
        Email
        <input id="email" name="email" type="email" autoComplete="email" required className={fieldClass} />
      </label>
      <label className="block text-sm font-extrabold" htmlFor="password">
        Password
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClass}
        />
      </label>
      <Message state={state} />
      <button className={btnPrimary} type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Log in"}
      </button>
      <p className="text-sm">
        <Link href="/reset" className="font-extrabold text-teal">
          Forgot the password
        </Link>
        {" · "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-extrabold text-teal">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signUp, empty);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm font-extrabold" htmlFor="displayName">
        What should I call you
        <input id="displayName" name="displayName" type="text" autoComplete="name" className={fieldClass} />
      </label>
      <label className="block text-sm font-extrabold" htmlFor="email">
        Email
        <input id="email" name="email" type="email" autoComplete="email" required className={fieldClass} />
      </label>
      <label className="block text-sm font-extrabold" htmlFor="password">
        Password
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={fieldClass}
        />
      </label>
      <Message state={state} />
      <button className={btnPrimary} type="submit" disabled={pending}>
        {pending ? "Creating the account…" : "Create account"}
      </button>
      <p className="text-sm">
        Already have one?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-extrabold text-teal">
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(sendReset, empty);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-extrabold" htmlFor="email">
        Email
        <input id="email" name="email" type="email" autoComplete="email" required className={fieldClass} />
      </label>
      <Message state={state} />
      <button className={btnPrimary} type="submit" disabled={pending}>
        {pending ? "Sending…" : "Email me a reset link"}
      </button>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, empty);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-extrabold" htmlFor="password">
        New password
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={fieldClass}
        />
      </label>
      <Message state={state} />
      <button className={btnPrimary} type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save the new password"}
      </button>
    </form>
  );
}
