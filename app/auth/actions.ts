"use server";

import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/paths";
import { siteUrl } from "@/lib/pricing";

export type FormState = { error: string; ok: string };

function emailOf(formData: FormData): string {
  return String(formData.get("email") || "").trim().toLowerCase();
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) {
    return { error: "Accounts are not configured yet.", ok: "" };
  }
  const email = emailOf(formData);
  const password = String(formData.get("password") || "");
  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password did not match.", ok: "" };
  redirect(next);
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) {
    return { error: "Accounts are not configured yet.", ok: "" };
  }
  const email = emailOf(formData);
  const password = String(formData.get("password") || "");
  const displayName = String(formData.get("displayName") || "").trim().slice(0, 80);
  if (password.length < 8) return { error: "Use at least 8 characters.", ok: "" };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: displayName ? { display_name: displayName } : undefined,
      emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(safeNextPath(formData.get("next")))}`,
    },
  });
  if (error) return { error: "Could not create that account. Try a different email.", ok: "" };
  if (data.session) redirect(safeNextPath(formData.get("next")));
  return { error: "", ok: "Check your email to confirm the account, then log in." };
}

export async function sendReset(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) {
    return { error: "Accounts are not configured yet.", ok: "" };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(emailOf(formData), {
    redirectTo: `${siteUrl()}/auth/callback?next=/reset/update`,
  });
  if (error) return { error: "Could not send the reset email.", ok: "" };
  return { error: "", ok: "If that inbox is on an account, the reset link is on its way." };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) {
    return { error: "Accounts are not configured yet.", ok: "" };
  }
  const password = String(formData.get("password") || "");
  if (password.length < 8) return { error: "Use at least 8 characters.", ok: "" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "The reset link may have expired. Request another one.", ok: "" };
  redirect("/account");
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}

export async function updateDisplayName(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: "Accounts are not configured yet.", ok: "" };
  const name = String(formData.get("displayName") || "").trim();
  if (name.length > 80) return { error: "Keep the name under 80 characters.", ok: "" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again.", ok: "" };
  const { error } = await supabase.from("profiles").update({ display_name: name || null }).eq("id", user.id);
  if (error) return { error: "Could not save your name.", ok: "" };
  return { error: "", ok: "Saved." };
}
