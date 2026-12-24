import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { allowFixtureSession, previewLessonsUnlocked, shouldNoindex } from "@/lib/flags";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

const FREE_LESSON = "/learn/prep-that-prevents-chaos/start-with-clean-data";

function needsLogin(pathname: string): boolean {
  if (pathname === FREE_LESSON) return false;
  if (pathname.startsWith("/learn") && previewLessonsUnlocked()) return false;
  return (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/tools") ||
    pathname.startsWith("/tool") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/learn")
  );
}

function finish(response: NextResponse, request: NextRequest): NextResponse {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (shouldNoindex({ host, siteUrl: process.env.NEXT_PUBLIC_SITE_URL })) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/api/stripe/webhook") ||
    pathname.startsWith("/api/health") ||
    pathname.startsWith("/api/license/verify")
  ) {
    return finish(NextResponse.next(), request);
  }

  if (!isSupabaseConfigured()) {
    if (needsLogin(pathname) && !allowFixtureSession()) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      url.searchParams.set("error", "config");
      return finish(NextResponse.redirect(url), request);
    }
    return finish(NextResponse.next(), request);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (needsLogin(pathname) && !user && !allowFixtureSession()) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => {
      redirect.cookies.set(cookie.name, cookie.value);
    });
    return finish(redirect, request);
  }

  return finish(response, request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
