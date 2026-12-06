import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/server/public-data";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/admin", "/api/", "/auth/", "/login", "/signup", "/onboarding", "/forgot-password", "/reset-password", "/verify-email", "/services/*/checkout", "/projects/new"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
