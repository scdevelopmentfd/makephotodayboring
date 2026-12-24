import { hasToolAccess, type AccessGrant } from "@/lib/access";
import { catalogTool, toolDownloadUrl } from "@/lib/tools-catalog";

export type DownloadGate =
  | { status: 200; url: string }
  | { status: 401 | 403 | 404 | 503; error: string };

export function gateToolDownload(input: {
  slug: string;
  signedIn: boolean;
  grants: AccessGrant[];
  now: Date;
}): DownloadGate {
  const tool = catalogTool(input.slug);
  if (!tool || tool.kind !== "desktop") {
    return { status: 404, error: "Unknown download." };
  }
  if (!input.signedIn) return { status: 401, error: "Sign in required." };
  if (!hasToolAccess(input.grants, input.now)) {
    return { status: 403, error: "Active tool access required." };
  }
  const url = toolDownloadUrl(tool.slug);
  if (!url) return { status: 503, error: "Download is not configured." };
  return { status: 200, url };
}
