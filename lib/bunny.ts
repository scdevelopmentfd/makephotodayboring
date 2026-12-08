import { createHash } from "node:crypto";

/**
 * Bunny Stream embed-view token.
 * SHA256 hex of `securityKey + videoId + expirationUnix`.
 * https://docs.bunny.net/stream/token-authentication
 */
export function bunnyEmbedToken(
  securityKey: string,
  videoId: string,
  expiresUnix: number,
): string {
  return createHash("sha256")
    .update(`${securityKey}${videoId}${expiresUnix}`)
    .digest("hex");
}

export function bunnyEmbedUrl(input: {
  libraryId: string;
  videoId: string;
  securityKey: string;
  expiresUnix: number;
  host?: string;
}): string {
  const token = bunnyEmbedToken(input.securityKey, input.videoId, input.expiresUnix);
  const host = input.host || "iframe.mediadelivery.net";
  const url = new URL(`https://${host}/embed/${input.libraryId}/${input.videoId}`);
  url.searchParams.set("token", token);
  url.searchParams.set("expires", String(input.expiresUnix));
  url.searchParams.set("preload", "true");
  url.searchParams.set("responsive", "true");
  return url.toString();
}

export function signLessonVideo(videoId: string, now: Date): string | null {
  const trimmed = videoId.trim();
  if (!trimmed) return null;
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID?.trim();
  const securityKey = process.env.BUNNY_STREAM_TOKEN_KEY?.trim();
  if (!libraryId || !securityKey) return null;
  const ttlRaw = Number(process.env.BUNNY_TOKEN_TTL_SECONDS || 3600);
  const ttl = Number.isFinite(ttlRaw) && ttlRaw >= 60 && ttlRaw <= 86400 ? ttlRaw : 3600;
  const expiresUnix = Math.floor(now.getTime() / 1000) + ttl;
  const host = process.env.BUNNY_STREAM_EMBED_HOST?.trim() || undefined;
  return bunnyEmbedUrl({
    libraryId,
    videoId: trimmed,
    securityKey,
    expiresUnix,
    host,
  });
}
