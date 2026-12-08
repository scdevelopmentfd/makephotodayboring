import { hasCourseAccess, hasToolAccess, toolEndsAt } from "@/lib/access";
import { getViewer } from "@/lib/viewer";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Sign in first." }, { status: 401 });
  const now = new Date();
  const ends = toolEndsAt(viewer.grants, now);
  return Response.json({
    course: hasCourseAccess(viewer.grants, now),
    tool: hasToolAccess(viewer.grants, now),
    toolEndsAt: ends ? ends.toISOString() : null,
  });
}
