/**
 * Local screenshot switch. Never honored on Render.
 * Set SCREENSHOT_FIXTURES=1 only on a machine you control, to render the
 * dashboard without a Supabase project. The production service sets RENDER.
 */
export function allowFixtureSession(): boolean {
  if (process.env.SCREENSHOT_FIXTURES !== "1") return false;
  if (process.env.RENDER || process.env.RENDER_SERVICE_ID) return false;
  return true;
}

function nonEmpty(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

/** Any real Supabase credential. The preview unlock must not run beside these. */
export function supabaseKeysPresent(): boolean {
  return (
    nonEmpty(process.env.NEXT_PUBLIC_SUPABASE_URL) ||
    nonEmpty(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
    nonEmpty(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

/**
 * Review switch for a host with no accounts.
 * Set PREVIEW_UNLOCK_LESSONS=1. Off unless that exact value is set, and
 * ignored as soon as a Supabase key is present.
 */
export function previewLessonsUnlocked(): boolean {
  if (process.env.PREVIEW_UNLOCK_LESSONS !== "1") return false;
  if (supabaseKeysPresent()) return false;
  return true;
}

export function hostShouldNoindex(host: string | null | undefined): boolean {
  if (!host) return false;
  const bare = host
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    ?.split(":")[0];
  if (!bare) return false;
  if (bare === "localhost" || bare === "127.0.0.1" || bare === "[::1]") return true;
  return bare.endsWith(".onrender.com");
}

export function shouldNoindex(input: { host?: string | null; siteUrl?: string | null }): boolean {
  if (previewLessonsUnlocked()) return true;
  if (hostShouldNoindex(input.host)) return true;
  if (input.siteUrl && hostShouldNoindex(input.siteUrl)) return true;
  return false;
}
