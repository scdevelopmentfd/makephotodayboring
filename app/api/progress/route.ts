import { gateLesson } from "@/lib/access";
import { allowFixtureSession } from "@/lib/flags";
import { getCourse } from "@/lib/content/course";
import { findLesson } from "@/lib/content/load-course";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getViewer } from "@/lib/viewer";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    moduleSlug?: string;
    lessonSlug?: string;
    completed?: boolean;
  } | null;
  const moduleSlug = body?.moduleSlug ?? "";
  const lessonSlug = body?.lessonSlug ?? "";
  if (!SLUG.test(moduleSlug) || !SLUG.test(lessonSlug)) {
    return Response.json({ error: "Unknown lesson." }, { status: 400 });
  }
  const found = findLesson(await getCourse(), moduleSlug, lessonSlug);
  if (!found) return Response.json({ error: "Unknown lesson." }, { status: 404 });
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Sign in to save your place." }, { status: 401 });
  const gate = gateLesson({
    signedIn: true,
    freePreview: found.lesson.freePreview,
    grants: viewer.grants,
    now: new Date(),
    next: `/learn/${moduleSlug}/${lessonSlug}`,
  });
  if (gate.kind !== "allow") {
    return Response.json({ error: "That lesson is not open on this account." }, { status: 403 });
  }
  const completed = Boolean(body?.completed);
  if (allowFixtureSession() || !isSupabaseConfigured()) {
    return Response.json({ completed });
  }
  const supabase = await createClient();
  const { error } = await supabase.from("progress").upsert(
    {
      user_id: viewer.id,
      module_slug: moduleSlug,
      lesson_slug: lessonSlug,
      completed_at: completed ? new Date().toISOString() : null,
    },
    { onConflict: "user_id,module_slug,lesson_slug" },
  );
  if (error) return Response.json({ error: "Could not save that." }, { status: 500 });
  return Response.json({ completed });
}
