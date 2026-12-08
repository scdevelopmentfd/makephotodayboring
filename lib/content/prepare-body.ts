/** Screenshots of Sean's live GotPhoto account. Left out of the repo on purpose. */
export const COMING_SOON_SCREENSHOTS = new Set([
  "figure1_import_screen.jpg",
  "figure2_campaign_profile.jpg",
  "figure3_registration_email.jpg",
]);

export function fileNameFromMarkdownPath(src: string): string {
  const cleaned = src.split("?")[0]?.split("#")[0] ?? src;
  const name = cleaned.split("/").pop() ?? "";
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

export function isComingSoonScreenshot(src: string | undefined): boolean {
  if (!src) return false;
  return COMING_SOON_SCREENSHOTS.has(fileNameFromMarkdownPath(src));
}

/**
 * Author notes stay in the MDX source. They are JSX comments and must not
 * become visible lesson text.
 */
export function stripAuthorComments(source: string): string {
  const withoutComments = source.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  return withoutComments
    .split("\n")
    .filter((line) => !line.includes("QUESTION FOR SEAN"))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
