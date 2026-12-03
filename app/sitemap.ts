import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { SEARCH_INDEXING_ENABLED } from "@/lib/seo-policy";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!SEARCH_INDEXING_ENABLED) return [];

  const paths = ["/", "/contacts", "/cookies", "/personal-data-consent", "/privacy"];
  return paths.map((path) => ({ url: new URL(path, SITE_URL).toString() }));
}
