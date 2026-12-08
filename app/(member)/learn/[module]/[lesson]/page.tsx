import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonView } from "@/components/lesson-view";
import { btnPrimary } from "@/components/styles";
import { gateLesson } from "@/lib/access";
import { signLessonVideo } from "@/lib/bunny";
import { getCourse } from "@/lib/content/course";
import { findLesson } from "@/lib/content/load-course";
import { previewLessonsUnlocked } from "@/lib/flags";
import { lessonHref } from "@/lib/paths";
import { getViewer } from "@/lib/viewer";

type Params = { module: string; lesson: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { module: moduleSlug, lesson: lessonSlug } = await params;
  const found = findLesson(await getCourse(), moduleSlug, lessonSlug);
  if (!found) return { title: "Lesson" };
  return { title: found.lesson.title, description: found.lesson.summary };
}

export default async function LessonPage({ params }: { params: Promise<Params> }) {
  const { module: moduleSlug, lesson: lessonSlug } = await params;
  const course = await getCourse();
  const found = findLesson(course, moduleSlug, lessonSlug);
  if (!found) notFound();
  const viewer = previewLessonsUnlocked() ? null : await getViewer();
  const nextPath = lessonHref(moduleSlug, lessonSlug);
  const gate = previewLessonsUnlocked()
    ? ({ kind: "allow" } as const)
    : gateLesson({
        signedIn: Boolean(viewer),
        freePreview: found.lesson.freePreview,
        grants: viewer?.grants ?? [],
        now: new Date(),
        next: nextPath,
      });

  if (gate.kind === "login") {
    return (
      <Paywall
        title={found.lesson.title}
        summary={found.lesson.summary}
        body="Log in to open this lesson. The first lesson of the guide is free if you want to look around first."
        href={`/login?next=${encodeURIComponent(nextPath)}`}
        label="Log in"
      />
    );
  }
  if (gate.kind === "buy-course") {
    return (
      <Paywall
        title={found.lesson.title}
        summary={found.lesson.summary}
        body="This lesson comes with the guide. Your account is in. The purchase is not."
        href="/pricing"
        label="See pricing"
      />
    );
  }

  const previous = found.index > 0 ? course.lessons[found.index - 1] : null;
  const next = found.index < course.lessons.length - 1 ? course.lessons[found.index + 1] : null;
  const completed = Boolean(
    viewer?.progress.some(
      (row) => row.moduleSlug === moduleSlug && row.lessonSlug === lessonSlug && row.completedAt,
    ),
  );
  return (
    <LessonView
      module={found.module}
      lesson={found.lesson}
      videoUrl={signLessonVideo(found.lesson.videoId, new Date())}
      videoConfigured={Boolean(process.env.BUNNY_STREAM_LIBRARY_ID && process.env.BUNNY_STREAM_TOKEN_KEY)}
      previous={previous ? { href: lessonHref(previous.moduleSlug, previous.slug), title: previous.title } : null}
      next={next ? { href: lessonHref(next.moduleSlug, next.slug), title: next.title } : null}
      signedIn={Boolean(viewer)}
      completed={completed}
    />
  );
}

function Paywall({
  title,
  summary,
  body,
  href,
  label,
}: {
  title: string;
  summary: string;
  body: string;
  href: string;
  label: string;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Locked lesson</p>
      <h1 className="mt-2 text-4xl text-teal">{title}</h1>
      <p className="mt-3 text-lg">{summary}</p>
      <p className="mt-4 leading-7">{body}</p>
      <Link href={href} className={`${btnPrimary} mt-6`}>
        {label}
      </Link>
    </div>
  );
}
