import fs from "node:fs/promises";
import { canDownloadLesson } from "@/lib/access";
import { previewLessonsUnlocked } from "@/lib/flags";
import { getCourse } from "@/lib/content/course";
import { findLesson } from "@/lib/content/load-course";
import { downloadContentType, downloadFilePath, findLessonDownload } from "@/lib/downloads";
import { getViewer } from "@/lib/viewer";

type Params = { module: string; lesson: string; file: string };

export async function GET(_request: Request, context: { params: Promise<Params> }) {
  const { module: moduleSlug, lesson: lessonSlug, file } = await context.params;
  const found = findLesson(await getCourse(), moduleSlug, lessonSlug);
  if (!found) return new Response("Not found", { status: 404 });
  const download = findLessonDownload(found.lesson, file);
  const fullPath = downloadFilePath(file);
  if (!download || !fullPath) return new Response("Not found", { status: 404 });
  const viewer = previewLessonsUnlocked() ? null : await getViewer();
  const allowed =
    previewLessonsUnlocked() ||
    canDownloadLesson({
      freePreview: found.lesson.freePreview,
      grants: viewer?.grants ?? [],
      now: new Date(),
    });
  if (!allowed) {
    return new Response(viewer ? "Purchase required" : "Sign in required", { status: viewer ? 403 : 401 });
  }
  try {
    const bytes = await fs.readFile(fullPath);
    return new Response(bytes, {
      headers: {
        "content-type": downloadContentType(file),
        "content-disposition": `attachment; filename="${download.file}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
