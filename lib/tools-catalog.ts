export type ToolKind = "web" | "desktop";

export type CatalogTool = {
  slug: string;
  name: string;
  summary: string;
  kind: ToolKind;
  platforms: string;
  launchPath?: string;
  downloadEnv?: string;
};

export const TOOLS_CATALOG: CatalogTool[] = [
  {
    slug: "photo-day-automation",
    name: "Photo Day Automation",
    summary: "Browser tool. Drop the GotPhoto exports, check the QC list, and download the Pixnub files.",
    kind: "web",
    platforms: "Web",
    launchPath: "/tool",
  },
  {
    slug: "rostershot",
    name: "RosterShot",
    summary: "Desktop tether and Pixnub Finalize app for photo day capture.",
    kind: "desktop",
    platforms: "macOS / Windows",
    downloadEnv: "TOOL_DOWNLOAD_ROSTERSHOT",
  },
  {
    slug: "jobfolders",
    name: "JobFolders",
    summary: "Desktop job folder builder for the season's shoots.",
    kind: "desktop",
    platforms: "macOS / Windows",
    downloadEnv: "TOOL_DOWNLOAD_JOBFOLDERS",
  },
  {
    slug: "leagueclean",
    name: "LeagueClean",
    summary: "Roster cleanup before the files go into GotPhoto.",
    kind: "desktop",
    platforms: "macOS / Windows",
    downloadEnv: "TOOL_DOWNLOAD_LEAGUECLEAN",
  },
  {
    slug: "rostergrade",
    name: "RosterGrade",
    summary: "Roster validation so missing IDs show up before Saturday.",
    kind: "desktop",
    platforms: "macOS / Windows",
    downloadEnv: "TOOL_DOWNLOAD_ROSTERGRADE",
  },
];

export function catalogTool(slug: string): CatalogTool | null {
  return TOOLS_CATALOG.find((tool) => tool.slug === slug) ?? null;
}

export function toolDownloadUrl(slug: string): string | null {
  const tool = catalogTool(slug);
  if (!tool?.downloadEnv) return null;
  const value = process.env[tool.downloadEnv]?.trim();
  return value || null;
}

export function gatedDownloadPath(slug: string): string {
  return `/api/downloads/tool/${slug}`;
}
