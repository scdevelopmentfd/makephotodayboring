import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/pricing";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const paths = ["", "/pricing", "/course", "/demo", "/login", "/signup", "/refunds", "/terms", "/privacy", "/learn/prep-that-prevents-chaos/start-with-clean-data"];
  return paths.map((path) => ({ url: `${base}${path || "/"}` }));
}
