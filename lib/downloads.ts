import path from "node:path";
import type { Lesson, LessonDownload } from "@/lib/content/types";

const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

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
  const lower = file.toLowerCase();
  if (lower.endsWith(".csv")) return "text/csv; charset=utf-8";
  if (lower.endsWith(".md")) return "text/markdown; charset=utf-8";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".xlsx")) {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}
