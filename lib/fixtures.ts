import { addMonthsUtc } from "@/lib/dates";
import type { Viewer } from "@/lib/viewer";

export function fixtureViewer(): Viewer {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    email: "jordan.sample@example.com",
    displayName: "Jordan Sample",
    isAdmin: false,
    stripeCustomerId: "cus_sample",
    stripeSubscriptionId: "sub_sample",
    subscriptionStatus: "active",
    cancelAtPeriodEnd: false,
    subscriptionPeriodEnd: addMonthsUtc(new Date("2026-11-01T15:00:00.000Z"), 12).toISOString(),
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
        lessonSlug: "structure-the-spreadsheet-for-gotphoto",
        completedAt: "2026-11-03T15:00:00.000Z",
      },
      {
        moduleSlug: "prep-that-prevents-chaos",
        lessonSlug: "import-the-roster-and-confirm-the-gotphoto-fields",
        completedAt: "2026-11-04T15:00:00.000Z",
      },
      {
        moduleSlug: "prep-that-prevents-chaos",
        lessonSlug: "make-gotphoto-handle-the-repetitive-communication",
        completedAt: "2026-11-05T15:00:00.000Z",
      },
    ],
  };
}
