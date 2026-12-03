import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { SEARCH_INDEXING_ENABLED } from "@/lib/seo-policy";
import { IS_REVIEW_DEMO } from "@/lib/demo-mode";

export default function robots(): MetadataRoute.Robots {
  if (IS_REVIEW_DEMO) return { rules: { userAgent: "*", disallow: "/" } };

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin"],
    },
    // A staging server remains crawlable so robots can read its noindex tags.
    ...(SEARCH_INDEXING_ENABLED ? {
      sitemap: `${SITE_URL}/sitemap.xml`,
      host: SITE_URL,
    } : {}),
  };
}
