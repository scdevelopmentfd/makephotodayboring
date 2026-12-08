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

  it("keeps only module 1 lesson 1 free", () => {
    const free = course.lessons.filter((lesson) => lesson.freePreview);
    expect(free.map((lesson) => `${lesson.moduleSlug}/${lesson.slug}`)).toEqual([
      "prep-that-prevents-chaos/start-with-clean-data",
    ]);
  });

  it("uses the real Module 1 lessons and leaves Modules 2 to 4 as placeholders", () => {
    const module1 = course.modules[0];
    expect(module1?.lessons.map((lesson) => lesson.slug)).toEqual([
      "module-overview",
      "start-with-clean-data",
      "structure-the-spreadsheet-for-gotphoto",
      "import-the-roster-and-confirm-the-gotphoto-fields",
      "make-gotphoto-handle-the-repetitive-communication",
      "prepare-athlete-identification-entagged",
      "charge-pack-and-verify-the-equipment",
      "build-and-record-the-camera-and-lighting-setup",
      "the-final-go-no-go-check",
    ]);
    expect(module1?.lessons[1]?.body).toContain("Bad data creates work later");
    expect(module1?.lessons[1]?.downloads.map((file) => file.file)).toEqual([
      "M1L1_Clean_Roster_Template.xlsx",
      "M1L1_Clean_Roster_Template.csv",
      "M1L1_Roster_Intake_Checklist.pdf",
    ]);
    for (const lesson of course.lessons) {
      expect(lesson.body).not.toContain("QUESTION FOR SEAN");
      expect(lesson.body).not.toContain("{/*");
    }
    for (const mod of course.modules.slice(1)) {
      expect(mod.lessons.length).toBeGreaterThan(0);
      for (const lesson of mod.lessons) {
        expect(lesson.body).toContain("Placeholder lesson");
      }
    }
  });

  it("keeps Sean's questions in the Module 1 source and not in the rendered body", () => {
    const dir = path.join(process.cwd(), "content/course/01-prep-that-prevents-chaos");
    const sources = fs.readdirSync(dir).filter((name) => name.endsWith(".mdx"));
    const withQuestions = sources.filter((name) =>
      fs.readFileSync(path.join(dir, name), "utf8").includes("QUESTION FOR SEAN"),
    );
    expect(withQuestions.length).toBeGreaterThan(5);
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
