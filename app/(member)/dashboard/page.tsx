import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardView } from "@/components/dashboard-view";
import { getCourse } from "@/lib/content/course";
import { hasCourseAccess, hasToolAccess, toolEndsAt } from "@/lib/access";
import { formatLongDate } from "@/lib/dates";
import { lessonHref } from "@/lib/paths";
import { checkoutConfigured } from "@/lib/pricing";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/dashboard");
  const course = await getCourse();
  const now = new Date();
  const doneKeys = new Set(
    viewer.progress
      .filter((row) => row.completedAt)
      .map((row) => `${row.moduleSlug}/${row.lessonSlug}`),
  );
  const next = course.lessons.find((lesson) => !doneKeys.has(`${lesson.moduleSlug}/${lesson.slug}`));
  const toolEnd = toolEndsAt(viewer.grants, now);
  return (
    <DashboardView
      name={viewer.displayName || viewer.email}
      done={doneKeys.size}
      total={course.lessons.length}
      resume={next ? { href: lessonHref(next.moduleSlug, next.slug), title: next.title } : null}
      modules={course.modules.map((mod) => ({
        ...mod,
        done: mod.lessons.filter((lesson) => doneKeys.has(`${mod.slug}/${lesson.slug}`)).length,
      }))}
      course={hasCourseAccess(viewer.grants, now)}
      tool={hasToolAccess(viewer.grants, now)}
      toolUntil={toolEnd ? formatLongDate(toolEnd) : null}
      checkoutReady={checkoutConfigured()}
    />
  );
}
