import type { MetadataRoute } from "next";

import { publicEnv } from "@/lib/env/public";
import { absoluteUrl } from "@/lib/site";

/** Everything is disallowed until launch (NEXT_PUBLIC_ALLOW_INDEXING=true in production). */
export default function robots(): MetadataRoute.Robots {
  if (!publicEnv.NEXT_PUBLIC_ALLOW_INDEXING) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/busca"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
