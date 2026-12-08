const BLOCKED_PREFIXES = ["/login", "/signup", "/reset", "/auth/"];

export function safeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("\\") || trimmed.includes("\n") || trimmed.includes("\r")) {
    return fallback;
  }
  if (trimmed.includes("://")) return fallback;
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.includes("://")) {
    return fallback;
  }
  if (BLOCKED_PREFIXES.some((prefix) => decoded.startsWith(prefix))) return fallback;
  return trimmed;
}

export function lessonHref(moduleSlug: string, lessonSlug: string): string {
  return `/learn/${moduleSlug}/${lessonSlug}`;
}
