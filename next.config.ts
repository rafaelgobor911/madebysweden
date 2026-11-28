import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

import { productionProblems } from "./src/lib/env/production";

// A Vercel production build with a dangerous or missing setting fails here
// instead of going live (demo mode, test login, test salts, no site URL).
if (process.env.VERCEL_ENV === "production") {
  const problems = productionProblems(process.env);
  if (problems.length) {
    throw new Error(`Production settings:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  }
}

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
