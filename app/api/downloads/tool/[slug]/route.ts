import { gateToolDownload } from "@/lib/downloads-gate";
import { getViewer } from "@/lib/viewer";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const viewer = await getViewer();
  const gate = gateToolDownload({
    slug,
    signedIn: Boolean(viewer),
    grants: viewer?.grants ?? [],
    now: new Date(),
  });
  if (gate.status !== 200) {
    return new Response(gate.error, { status: gate.status });
  }
  return Response.redirect(gate.url, 302);
}
