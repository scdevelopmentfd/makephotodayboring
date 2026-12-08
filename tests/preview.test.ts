import { afterEach, describe, expect, it } from "vitest";
import { hostShouldNoindex, previewLessonsUnlocked, shouldNoindex, supabaseKeysPresent } from "@/lib/flags";

const KEYS = [
  "PREVIEW_UNLOCK_LESSONS",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SITE_URL",
] as const;

const saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("preview lesson unlock", () => {
  it("stays off unless the flag is exactly 1", () => {
    delete process.env.PREVIEW_UNLOCK_LESSONS;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(previewLessonsUnlocked()).toBe(false);
    process.env.PREVIEW_UNLOCK_LESSONS = "true";
    expect(previewLessonsUnlocked()).toBe(false);
    process.env.PREVIEW_UNLOCK_LESSONS = "1";
    expect(previewLessonsUnlocked()).toBe(true);
  });

  it("refuses to unlock when any Supabase key is present", () => {
    process.env.PREVIEW_UNLOCK_LESSONS = "1";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    expect(supabaseKeysPresent()).toBe(true);
    expect(previewLessonsUnlocked()).toBe(false);
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role";
    expect(previewLessonsUnlocked()).toBe(false);
  });
});

describe("indexing", () => {
  it("hides onrender hosts and leaves the real domain crawlable", () => {
    delete process.env.PREVIEW_UNLOCK_LESSONS;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(hostShouldNoindex("makephotodayboring-preview.onrender.com")).toBe(true);
    expect(hostShouldNoindex("makephotodayboring.com")).toBe(false);
    expect(shouldNoindex({ host: "makephotodayboring.com", siteUrl: "https://makephotodayboring.com" })).toBe(
      false,
    );
    expect(shouldNoindex({ host: "makephotodayboring-preview.onrender.com" })).toBe(true);
    process.env.PREVIEW_UNLOCK_LESSONS = "1";
    expect(shouldNoindex({ host: "review.example.com", siteUrl: "https://review.example.com" })).toBe(true);
  });
});
