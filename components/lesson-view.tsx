import Link from "next/link";
import { MarkComplete } from "@/components/mark-complete";
import { MarkdownBody } from "@/components/markdown-body";
import { btnPrimary, btnSecondary } from "@/components/styles";
import type { CourseModule, Lesson } from "@/lib/content/types";
import { lessonHref } from "@/lib/paths";

export function LessonView({
  module,
  lesson,
  videoUrl,
  videoConfigured,
  previous,
  next,
  signedIn,
  completed,
}: {
  module: CourseModule;
  lesson: Lesson;
  videoUrl: string | null;
  videoConfigured: boolean;
  previous: { href: string; title: string } | null;
  next: { href: string; title: string } | null;
  signedIn: boolean;
  completed: boolean;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">
        Module {module.position} · {module.title}
      </p>
      <h1 className="mt-2 text-4xl text-teal sm:text-5xl">{lesson.title}</h1>
      <p className="mt-3 text-lg leading-7 text-brown-soft">{lesson.summary}</p>
      {lesson.freePreview ? (
        <p className="mt-4 rounded-2xl bg-mustard px-4 py-3 text-sm font-extrabold text-brown">
          This lesson is free. The rest of the guide comes with the purchase.
        </p>
      ) : null}

      <div className="mt-8 overflow-hidden rounded-3xl border border-brown/10 bg-teal text-cream">
        {videoUrl ? (
          <iframe
            src={videoUrl}
            title={lesson.title}
            className="aspect-video w-full"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="origin"
          />
        ) : (
          <div className="flex aspect-video flex-col items-start justify-end p-6">
            <p className="text-sm font-extrabold uppercase tracking-wide text-mustard">Video</p>
            <p className="mt-2 max-w-md font-heading text-3xl">
              {lesson.videoId && !videoConfigured
                ? "The player keys are not set yet."
                : "The lesson video will play here."}
            </p>
            <p className="mt-2 text-sm text-cream/80">
              {lesson.duration ? `About ${lesson.duration}. ` : ""}
              It is not recorded yet.
            </p>
          </div>
        )}
      </div>

      <div className="mt-8">
        <MarkdownBody source={lesson.body} moduleSlug={lesson.moduleSlug} lessonSlug={lesson.slug} />
      </div>

      {lesson.steps.length > 0 ? (
        <section className="mt-8 rounded-3xl border border-brown/10 bg-paper p-5">
          <h2 className="text-2xl text-teal">Do this now</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 leading-7">
            {lesson.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ) : null}

      {lesson.downloads.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-2xl text-teal">Downloads</h2>
          <ul className="mt-3 space-y-3">
            {lesson.downloads.map((file) => (
              <li key={file.file} className="rounded-2xl border border-brown/10 bg-paper p-4">
                <a
                  className="font-extrabold text-teal"
                  href={`/api/download/${lesson.moduleSlug}/${lesson.slug}/${file.file}`}
                >
                  {file.title}
                </a>
                {file.description ? <p className="mt-1 text-sm leading-6">{file.description}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {lesson.toolLink ? (
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/tool" className={btnPrimary}>
            Open Photo Day Automation
          </Link>
          <Link href="/demo" className={btnSecondary}>
            Or try the public demo
          </Link>
        </div>
      ) : null}

      <div className="mt-10 border-t border-brown/10 pt-6">
        {signedIn ? (
          <MarkComplete moduleSlug={lesson.moduleSlug} lessonSlug={lesson.slug} completed={completed} />
        ) : (
          <p className="font-bold">
            <Link href={`/signup?next=${encodeURIComponent(lessonHref(lesson.moduleSlug, lesson.slug))}`} className="text-teal">
              Create an account
            </Link>{" "}
            to save your place in this lesson.
          </p>
        )}
      </div>

      <div className="mt-8 flex flex-col justify-between gap-3 sm:flex-row">
        {previous ? (
          <Link href={previous.href} className="font-extrabold text-teal">
            ← {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={next.href} className="font-extrabold text-teal sm:text-right">
            {next.title} →
          </Link>
        ) : null}
      </div>
    </article>
  );
}
