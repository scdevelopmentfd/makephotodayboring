import { addMonthsUtc } from "@/lib/dates";
import type { Viewer } from "@/lib/viewer";

export function fixtureViewer(): Viewer {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    email: "jordan.sample@example.com",
    displayName: "Jordan Sample",
    isAdmin: false,
    stripeCustomerId: "cus_sample",
    grants: [
      {
        access: "course",
        status: "active",
        startsAt: new Date("2026-11-01T15:00:00.000Z"),
        endsAt: null,
      },
      {
        access: "tool",
        status: "active",
        startsAt: new Date("2026-11-01T15:00:00.000Z"),
        endsAt: addMonthsUtc(new Date("2026-11-01T15:00:00.000Z"), 12),
      },
    ],
    progress: [
      {
        moduleSlug: "prep-that-prevents-chaos",
        lessonSlug: "start-with-clean-data",
        completedAt: "2026-11-02T15:00:00.000Z",
      },
      {
        moduleSlug: "prep-that-prevents-chaos",
        lessonSlug: "confirm-the-job",
        completedAt: "2026-11-03T15:00:00.000Z",
      },
      {
        moduleSlug: "prep-that-prevents-chaos",
        lessonSlug: "the-roster-template",
        completedAt: "2026-11-04T15:00:00.000Z",
      },
      {
        moduleSlug: "prep-that-prevents-chaos",
        lessonSlug: "gear-that-does-not-surprise-you",
        completedAt: "2026-11-05T15:00:00.000Z",
      },
    ],
  };
}
