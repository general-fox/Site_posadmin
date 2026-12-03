/** Set before building and starting a publicly reachable staging server. */
export const SEARCH_INDEXING_ENABLED =
  process.env.NEXT_PUBLIC_REVIEW_DEMO !== "true" &&
  process.env.SITE_NOINDEX !== "true";
