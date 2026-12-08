import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { hasCourseAccess } from "@/lib/access";
import { previewLessonsUnlocked } from "@/lib/flags";
import { getCourse } from "@/lib/content/course";
import { lessonHref } from "@/lib/paths";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "The guide" };

async function Syllabus() {
  const [course, viewer] = await Promise.all([getCourse(), getViewer()]);
  const preview = previewLessonsUnlocked();
  const open = preview || (viewer ? hasCourseAccess(viewer.grants, new Date()) : false);
  return (
    <div className="mt-8 space-y-8">
      {course.modules.map((mod) => (
        <section key={mod.slug} id={mod.slug} className="rounded-3xl border border-brown/10 bg-paper p-5 sm:p-6">
          <p className="font-heading text-4xl text-mustard">0{mod.position}</p>
          <h2 className="text-3xl text-teal">{mod.title}</h2>
          <p className="mt-2 max-w-3xl leading-7">{mod.summary}</p>
          <ol className="mt-4 space-y-2">
            {mod.lessons.map((lesson) => {
              const href = lesson.freePreview || open ? lessonHref(mod.slug, lesson.slug) : "/pricing";
              return (
                <li key={lesson.slug} className="flex flex-col gap-1 border-t border-brown/10 py-3 sm:flex-row sm:items-baseline sm:justify-between">
                  <Link href={href} className="font-extrabold text-teal">
                    {lesson.position === 0 ? `Overview. ${lesson.title}` : `${lesson.position}. ${lesson.title}`}
                  </Link>
                  <span className="text-sm font-bold text-brown-soft">
                    {lesson.freePreview ? "Free" : preview ? "Open for review" : open ? "Included" : "Included with the guide"}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

export default function CoursePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Syllabus</p>
      <h1 className="mt-2 text-4xl text-teal sm:text-5xl">Four modules. That is the whole guide.</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8">
        Module 1 is written. The videos are still coming, so that big teal box is me admitting I have not sat
        down and talked yet. Modules 2, 3, and 4 are next. Lesson 1 is free. The rest opens when you buy.
      </p>
      <Suspense fallback={<p className="mt-8">Loading the syllabus…</p>}>
        <Syllabus />
      </Suspense>
    </div>
  );
}
