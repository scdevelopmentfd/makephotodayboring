import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadCourse } from "@/lib/content/load-course";

describe("course content", () => {
  const course = loadCourse();

  it("uses the four module titles from the outline", () => {
    expect(course.modules.map((mod) => mod.title)).toEqual([
      "Prep that Prevents Chaos",
      "Capture Rules that Prevent Choices",
      "Automation that Prevents Burnout",
      "Delivery that Prevents Regret",
    ]);
  });

  it("keeps only module 1 lesson 1 free and labels every body as a placeholder", () => {
    const free = course.lessons.filter((lesson) => lesson.freePreview);
    expect(free.map((lesson) => `${lesson.moduleSlug}/${lesson.slug}`)).toEqual([
      "prep-that-prevents-chaos/start-with-clean-data",
    ]);
    for (const lesson of course.lessons) {
      expect(lesson.body).toContain("Placeholder lesson");
      expect(lesson.title.length).toBeGreaterThan(0);
    }
  });

  it("points downloads at files that exist", () => {
    for (const lesson of course.lessons) {
      for (const file of lesson.downloads) {
        expect(fs.existsSync(path.join(process.cwd(), "content/downloads", file.file))).toBe(true);
      }
    }
  });
});

describe("tool package privacy", () => {
  it("does not call the network or browser storage", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "packages/photo-day-automation/src/index.tsx"),
      "utf8",
    );
    for (const banned of ["fetch(", "XMLHttpRequest", "sendBeacon", "WebSocket", "localStorage", "sessionStorage", "indexedDB"]) {
      expect(source.includes(banned)).toBe(false);
    }
  });
});
