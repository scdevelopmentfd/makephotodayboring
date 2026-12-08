import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { stripAuthorComments } from "@/lib/content/prepare-body";
import type { Course, CourseModule, Lesson, LessonDownload } from "@/lib/content/types";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asDownloads(value: unknown, fileLabel: string): LessonDownload[] {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    throw new Error(`${fileLabel}: downloads must be a list`);
  }
  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`${fileLabel}: download ${index + 1} is not a mapping`);
    }
    const record = item as Record<string, unknown>;
    const title = asString(record.title) || asString(record.label);
    const file = asString(record.file).split("/").pop() ?? "";
    if (!title || !file) {
      throw new Error(`${fileLabel}: each download needs a title and a file`);
    }
    return {
      title,
      file,
      description: asString(record.description) || asString(record.type),
    };
  });
}

function asSteps(value: unknown, fileLabel: string): string[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some((step) => typeof step !== "string")) {
    throw new Error(`${fileLabel}: steps must be a list of strings`);
  }
  return value.map((step) => step.trim()).filter(Boolean);
}

function readModule(dir: string): CourseModule {
  const metaPath = path.join(dir, "module.json");
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as Record<string, unknown>;
  const slug = asString(meta.slug);
  const title = asString(meta.title);
  const summary = asString(meta.summary);
  const position = meta.position;
  if (!SLUG.test(slug) || !title || typeof position !== "number") {
    throw new Error(`${metaPath} needs slug, title, and position`);
  }
  const lessonFiles = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".mdx"))
    .sort();
  const lessons = lessonFiles.map((name) => readLesson(path.join(dir, name), slug));
  const positions = new Set(lessons.map((lesson) => lesson.position));
  if (positions.size !== lessons.length) {
    throw new Error(`${slug} has two lessons with the same position`);
  }
  lessons.sort((a, b) => a.position - b.position);
  return { slug, title, summary, position, lessons };
}

function videoIdOf(data: Record<string, unknown>): string {
  const direct = asString(data.videoId);
  const video = data.video;
  if (!video || typeof video !== "object" || Array.isArray(video)) return direct;
  const record = video as Record<string, unknown>;
  const id = asString(record.id);
  const status = asString(record.status);
  if (!id || status === "not-recorded" || id.startsWith("TBD-")) return "";
  return id;
}

function durationOf(data: Record<string, unknown>): string {
  if (typeof data.estimatedMinutes === "number") return `${data.estimatedMinutes} min`;
  return asString(data.duration);
}

function readLesson(filePath: string, moduleSlug: string): Lesson {
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = matter(raw);
  const data = parsed.data as Record<string, unknown>;
  const fileSlug = path.basename(filePath).replace(/^\d+-/, "").replace(/\.mdx$/, "");
  const declared = asString(data.slug);
  const slug = declared || fileSlug;
  const title = asString(data.title);
  const position =
    typeof data.lesson === "number"
      ? data.lesson
      : typeof data.position === "number"
        ? data.position
        : fileSlug === "module-overview"
          ? 0
          : Number.NaN;
  if (!title || !Number.isInteger(position)) {
    throw new Error(`${filePath} needs title and a lesson number`);
  }
  if (!SLUG.test(slug)) {
    throw new Error(`${filePath} has a bad slug`);
  }
  return {
    slug,
    title,
    summary: asString(data.summary),
    position,
    moduleSlug,
    freePreview: data.freePreview === true,
    videoId: videoIdOf(data),
    duration: durationOf(data),
    downloads: asDownloads(data.downloads, filePath),
    steps: asSteps(data.steps, filePath),
    toolLink: data.toolLink === true,
    body: stripAuthorComments(parsed.content),
  };
}

const COURSE_ROOT = path.join(process.cwd(), "content", "course");

export function loadCourse(): Course {
  const root = COURSE_ROOT;
  if (!fs.existsSync(/* turbopackIgnore: true */ root)) {
    throw new Error(`Course folder not found: ${root}`);
  }
  const dirs = fs
    .readdirSync(/* turbopackIgnore: true */ root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(root, entry.name, "module.json")))
    .map((entry) => path.join(root, entry.name));
  const modules = dirs.map(readModule).sort((a, b) => a.position - b.position);
  const slugs = new Set<string>();
  for (const mod of modules) {
    if (slugs.has(mod.slug)) throw new Error(`Duplicate module slug ${mod.slug}`);
    slugs.add(mod.slug);
    for (const lesson of mod.lessons) {
      const key = `${mod.slug}/${lesson.slug}`;
      if (slugs.has(key)) throw new Error(`Duplicate lesson ${key}`);
      slugs.add(key);
    }
  }
  return {
    modules,
    lessons: modules.flatMap((mod) => mod.lessons),
  };
}

export function findLesson(
  course: Course,
  moduleSlug: string,
  lessonSlug: string,
): { module: CourseModule; lesson: Lesson; index: number } | null {
  const index = course.lessons.findIndex(
    (lesson) => lesson.moduleSlug === moduleSlug && lesson.slug === lessonSlug,
  );
  if (index < 0) return null;
  const lesson = course.lessons[index];
  const courseModule = course.modules.find((item) => item.slug === lesson.moduleSlug);
  if (!courseModule) return null;
  return { module: courseModule, lesson, index };
}
