import fs from "node:fs/promises";
import path from "node:path";
import { hasCourseAccess } from "@/lib/access";
import { previewLessonsUnlocked } from "@/lib/flags";
import { getCourse } from "@/lib/content/course";
import { fileNameFromMarkdownPath } from "@/lib/content/prepare-body";
import { downloadContentType } from "@/lib/downloads";
import { getViewer } from "@/lib/viewer";

type Params = { module: string; file: string };

const IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function imagePath(moduleSlug: string, file: string): string | null {
  if (!IMAGE_NAME.test(moduleSlug) || !IMAGE_NAME.test(file)) return null;
  const root = path.resolve(process.cwd(), "content", "images", moduleSlug);
  const full = path.resolve(root, file);
  if (full !== path.join(root, file)) return null;
  return full;
}

function referencedBy(body: string, file: string): boolean {
  return body.includes(`/images/${file}`) || body.includes(`./images/${file}`);
}

export async function GET(_request: Request, context: { params: Promise<Params> }) {
  const { module: moduleSlug, file: rawFile } = await context.params;
  const file = fileNameFromMarkdownPath(rawFile);
  const fullPath = imagePath(moduleSlug, file);
  if (!fullPath) return new Response("Not found", { status: 404 });

  const course = await getCourse();
  const inModule = course.lessons.filter((lesson) => lesson.moduleSlug === moduleSlug);
  if (!inModule.some((lesson) => referencedBy(lesson.body, file))) {
    return new Response("Not found", { status: 404 });
  }
  const isPublic = inModule.some((lesson) => lesson.freePreview && referencedBy(lesson.body, file));
  if (!isPublic && !previewLessonsUnlocked()) {
    const viewer = await getViewer();
    const allowed = viewer ? hasCourseAccess(viewer.grants, new Date()) : false;
    if (!allowed) {
      return new Response(viewer ? "Purchase required" : "Sign in required", { status: viewer ? 403 : 401 });
    }
  }

  try {
    const bytes = await fs.readFile(fullPath);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": downloadContentType(file),
        "cache-control": isPublic ? "public, max-age=86400" : "private, no-store",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
