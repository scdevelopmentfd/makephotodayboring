import type { ToolConfig } from "@photo-dad/photo-day-automation";
import { supportEmail } from "@/lib/pricing";

export function toolConfig(demo: boolean): ToolConfig {
  return {
    brandName: "Photo Day Automation",
    logoUrl: "/mark.svg",
    returnUrl: demo ? "/" : "/dashboard",
    returnLabel: demo ? "Back to the guide" : "Back to your dashboard",
    supportEmail: supportEmail(),
    helpLinks: [
      {
        label: "Free lesson: start with clean data",
        href: "/learn/prep-that-prevents-chaos/start-with-clean-data",
      },
    ],
    gate: "none",
    demo,
    showSiteChrome: false,
  };
}
