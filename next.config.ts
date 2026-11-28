import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

// Same base configuration as Buy My Volvo (see docs/DECISOES.md, D-01).
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Title, canonical and noindex in the first <head> for every crawler,
  // Googlebot included (Next streams metadata to it by default).
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|Googlebot`, "i"),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
