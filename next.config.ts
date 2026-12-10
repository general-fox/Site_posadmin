import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { SEARCH_INDEXING_ENABLED } from "./lib/seo-policy";

// Next's dev worker sets PORT to its bound port before it loads this config.
// Separate dev outputs so a second server cannot replace a running server's assets.
const devPort = process.env.PORT;
const previewDistDir = process.env.POSADMIN_PREVIEW_DIST_DIR ||
  `.next-preview-${devPort && /^\d+$/.test(devPort) ? devPort : "3000"}`;

const nextConfig = (phase: string): NextConfig => ({
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? previewDistDir : ".next-build",
  // Keep the title, canonical URL and favicon in the HTML head for every crawler.
  htmlLimitedBots: /.*/,
  ...(process.env.POSADMIN_DOCKER_BUILD === "1"
    ? { output: "standalone", outputFileTracingRoot: process.cwd() }
    : {}),
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.posadmin.ru" }],
        destination: "https://posadmin.ru/:path*",
        permanent: true,
      },
      { source: "/about", destination: "/#about", permanent: true },
    ];
  },
  async headers() {
    return [
      ...(!SEARCH_INDEXING_ENABLED ? [{
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      }] : []),
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
});

export default nextConfig;
