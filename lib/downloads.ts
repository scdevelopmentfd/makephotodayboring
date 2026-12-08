import path from "node:path";
import type { Lesson, LessonDownload } from "@/lib/content/types";

const FILE_NAME = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

export function findLessonDownload(lesson: Lesson, file: string): LessonDownload | null {
  if (!FILE_NAME.test(file)) return null;
  return lesson.downloads.find((item) => item.file === file) ?? null;
}

export function downloadFilePath(file: string): string | null {
  if (!FILE_NAME.test(file)) return null;
  const root = path.resolve(process.cwd(), "content/downloads");
  const full = path.resolve(root, file);
  if (full !== path.join(root, file)) return null;
  return full;
}

export function downloadContentType(file: string): string {
  if (file.endsWith(".csv")) return "text/csv; charset=utf-8";
  if (file.endsWith(".md")) return "text/markdown; charset=utf-8";
  return "application/octet-stream";
}
