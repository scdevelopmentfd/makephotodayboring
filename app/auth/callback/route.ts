import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeNextPath } from "@/lib/paths";
import { siteUrl } from "@/lib/pricing";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES = new Set<EmailOtpType>(["signup", "invite", "magiclink", "recovery", "email", "email_change"]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get("next"));
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const code = url.searchParams.get("code");
    const tokenHash = url.searchParams.get("token_hash");
    const type = url.searchParams.get("type");
    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
    } else if (tokenHash && type && OTP_TYPES.has(type as EmailOtpType)) {
      await supabase.auth.verifyOtp({ type: type as EmailOtpType, token_hash: tokenHash });
    }
  }
  return NextResponse.redirect(new URL(next, siteUrl()));
}
