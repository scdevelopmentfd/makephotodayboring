import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { shouldNoindex } from "@/lib/flags";
import { siteUrl } from "@/lib/pricing";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  if (shouldNoindex({ host, siteUrl: siteUrl() })) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/account", "/tool", "/admin", "/api/"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
