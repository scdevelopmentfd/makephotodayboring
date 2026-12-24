import { afterEach, describe, expect, it } from "vitest";
import { addMonthsUtc } from "@/lib/dates";
import { gateToolDownload } from "@/lib/downloads-gate";
import type { AccessGrant } from "@/lib/access";

const NOW = new Date("2026-06-01T12:00:00.000Z");
const saved = process.env.TOOL_DOWNLOAD_ROSTERSHOT;

afterEach(() => {
  if (saved === undefined) delete process.env.TOOL_DOWNLOAD_ROSTERSHOT;
  else process.env.TOOL_DOWNLOAD_ROSTERSHOT = saved;
});

function toolGrant(endsAt: Date): AccessGrant {
  return { access: "tool", status: "active", startsAt: NOW, endsAt };
}

describe("gated tool downloads", () => {
  it("requires login", () => {
    expect(
      gateToolDownload({ slug: "rostershot", signedIn: false, grants: [], now: NOW }),
    ).toEqual({ status: 401, error: "Sign in required." });
  });

  it("rejects a lapsed or missing tool entitlement", () => {
    expect(
      gateToolDownload({
        slug: "rostershot",
        signedIn: true,
        grants: [toolGrant(new Date("2026-05-01T00:00:00.000Z"))],
        now: NOW,
      }),
    ).toEqual({ status: 403, error: "Active tool access required." });
  });

  it("redirects an entitled member when the download URL is configured", () => {
    process.env.TOOL_DOWNLOAD_ROSTERSHOT = "https://downloads.example/rostershot.dmg";
    expect(
      gateToolDownload({
        slug: "rostershot",
        signedIn: true,
        grants: [toolGrant(addMonthsUtc(NOW, 12))],
        now: NOW,
      }),
    ).toEqual({ status: 200, url: "https://downloads.example/rostershot.dmg" });
  });

  it("returns 404 for an unknown slug", () => {
    expect(
      gateToolDownload({ slug: "not-a-tool", signedIn: true, grants: [toolGrant(addMonthsUtc(NOW, 12))], now: NOW }),
    ).toEqual({ status: 404, error: "Unknown download." });
  });
});
