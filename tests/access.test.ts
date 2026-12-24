import { describe, expect, it } from "vitest";
import { gateLesson, gateTool, hasCourseAccess, hasToolAccess, type AccessGrant } from "@/lib/access";
import { addMonthsUtc } from "@/lib/dates";
import { safeNextPath } from "@/lib/paths";
import { checkoutAmountDueCents } from "@/lib/billing/checkout-session";
import { PRICING, yearOneTotalCents } from "@/lib/pricing";
import { bunnyEmbedToken } from "@/lib/bunny";
import { downloadFilePath, findLessonDownload } from "@/lib/downloads";
import { isComingSoonScreenshot, stripAuthorComments } from "@/lib/content/prepare-body";
import type { Lesson } from "@/lib/content/types";

const NOW = new Date("2026-06-01T00:00:00.000Z");

function grant(partial: Partial<AccessGrant> & Pick<AccessGrant, "access">): AccessGrant {
  return {
    status: "active",
    startsAt: NOW,
    endsAt: partial.access === "course" ? null : addMonthsUtc(NOW, 12),
    ...partial,
  };
}

describe("entitlement gates", () => {
  it("lifetime course stays open and a lapsed tool does not", () => {
    const grants = [
      grant({ access: "course", endsAt: null }),
      grant({ access: "tool", endsAt: new Date("2026-05-01T00:00:00.000Z") }),
    ];
    expect(hasCourseAccess(grants, NOW)).toBe(true);
    expect(hasToolAccess(grants, NOW)).toBe(false);
  });

  it("a revoked course is closed even when ends_at is null", () => {
    const grants = [grant({ access: "course", status: "revoked", endsAt: null })];
    expect(hasCourseAccess(grants, NOW)).toBe(false);
  });

  it("the free preview is open to logged-out visitors and other lessons are not", () => {
    expect(
      gateLesson({ signedIn: false, freePreview: true, grants: [], now: NOW, next: "/learn/a/b" }).kind,
    ).toBe("allow");
    expect(
      gateLesson({ signedIn: false, freePreview: false, grants: [], now: NOW, next: "/learn/a/b" }),
    ).toEqual({ kind: "login", next: "/learn/a/b" });
    expect(
      gateLesson({
        signedIn: true,
        freePreview: false,
        grants: [],
        now: NOW,
        next: "/learn/a/b",
      }).kind,
    ).toBe("buy-course");
    expect(
      gateLesson({
        signedIn: true,
        freePreview: false,
        grants: [grant({ access: "course" })],
        now: NOW,
        next: "/learn/a/b",
      }).kind,
    ).toBe("allow");
  });

  it("tool access lapses without taking the course away", () => {
    const grants = [
      grant({ access: "course" }),
      grant({ access: "tool", endsAt: new Date("2026-01-01T00:00:00.000Z") }),
    ];
    expect(gateTool({ signedIn: true, grants, now: NOW, next: "/tool" })).toEqual({ kind: "renew-tool" });
    expect(gateLesson({ signedIn: true, freePreview: false, grants, now: NOW, next: "/learn/a/b" }).kind).toBe(
      "allow",
    );
  });

  it("a visitor with neither purchase is sent to buy, and a logged-out visitor to login", () => {
    expect(gateTool({ signedIn: false, grants: [], now: NOW, next: "/tool" })).toEqual({
      kind: "login",
      next: "/tool",
    });
    expect(gateTool({ signedIn: true, grants: [], now: NOW, next: "/tool" }).kind).toBe("buy-course");
    expect(
      gateTool({
        signedIn: true,
        grants: [grant({ access: "tool" })],
        now: NOW,
        next: "/tool",
      }).kind,
    ).toBe("allow");
  });

  it("a future-dated tool grant is not open yet", () => {
    const grants = [
      grant({
        access: "tool",
        startsAt: new Date("2026-07-01T00:00:00.000Z"),
        endsAt: new Date("2027-07-01T00:00:00.000Z"),
      }),
    ];
    expect(hasToolAccess(grants, NOW)).toBe(false);
    expect(hasToolAccess(grants, new Date("2026-08-01T00:00:00.000Z"))).toBe(true);
  });
});

describe("pricing", () => {
  it("Year 1 is $297 from the $197 course fee plus $100 tools", () => {
    expect(PRICING.yearOneCents).toBe(29700);
    expect(yearOneTotalCents()).toBe(29700);
    expect(checkoutAmountDueCents("course")).toBe(29700);
    expect(checkoutAmountDueCents("tool_renewal")).toBe(10000);
  });
});

describe("dates", () => {
  it("adds calendar months without overflowing short months", () => {
    expect(addMonthsUtc(new Date("2026-01-31T08:00:00.000Z"), 1).toISOString()).toBe(
      "2026-02-28T08:00:00.000Z",
    );
    expect(addMonthsUtc(new Date("2024-02-29T00:00:00.000Z"), 12).toISOString()).toBe(
      "2025-02-28T00:00:00.000Z",
    );
  });
});

describe("safe next path", () => {
  it("keeps relative paths and drops open redirects", () => {
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/learn/prep-that-prevents-chaos/start-with-clean-data")).toBe(
      "/learn/prep-that-prevents-chaos/start-with-clean-data",
    );
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/%2F%2Fevil.example")).toBe("/dashboard");
    expect(safeNextPath("/login")).toBe("/dashboard");
    expect(safeNextPath("/\\evil")).toBe("/dashboard");
  });
});

describe("bunny embed token", () => {
  it("matches the documented sha256 of key, video id, and expiry", () => {
    expect(bunnyEmbedToken("secret", "abc", 1700000000)).toBe(
      "d179e8038ab599e976c09b40b0006c8aae3c255001eed86a4fa51d118088f0dc",
    );
  });
});

describe("download paths", () => {
  const lesson = {
    downloads: [{ title: "Roster", file: "roster-template.csv", description: "" }],
  } as Lesson;

  it("allows a listed file and rejects traversal", () => {
    expect(findLessonDownload(lesson, "roster-template.csv")?.title).toBe("Roster");
    expect(findLessonDownload(lesson, "M1L1_Clean_Roster_Template.xlsx")?.title).toBeUndefined();
    expect(findLessonDownload(lesson, "../secret.csv")).toBeNull();
    expect(findLessonDownload(lesson, "other.csv")).toBeNull();
    expect(downloadFilePath("../secret.csv")).toBeNull();
    expect(downloadFilePath("roster-template.csv")).toMatch(/content\/downloads\/roster-template\.csv$/);
    expect(downloadFilePath("M1L1_Clean_Roster_Template.xlsx")).toMatch(/M1L1_Clean_Roster_Template\.xlsx$/);
    expect(isComingSoonScreenshot("./images/figure1_import_screen.jpg")).toBe(true);
    expect(isComingSoonScreenshot("./images/figure4_lighting_diagram.png")).toBe(false);
    expect(stripAuthorComments("Hello\n{/* QUESTION FOR SEAN: secret */}\nAfter")).toBe("Hello\n\nAfter");
  });
});
