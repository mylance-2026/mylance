import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/site";
import { SITE_URL, sitemapEntries } from "@/lib/server/public-data";

/** Every public page, including each published service, freelancer profile and open project. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
    ["", 1, "daily"], ["/explore", 0.9, "daily"], ["/projects", 0.8, "daily"], ["/freelancers", 0.8, "daily"], ["/categories", 0.7, "weekly"],
    ["/how-it-works", 0.6, "monthly"], ["/pricing", 0.6, "monthly"], ["/about", 0.5, "monthly"], ["/why-mylance", 0.5, "monthly"], ["/trust-and-safety", 0.5, "monthly"], ["/faq", 0.6, "monthly"], ["/contact", 0.4, "yearly"],
    ["/terms", 0.2, "yearly"], ["/privacy", 0.2, "yearly"], ["/community-guidelines", 0.2, "yearly"], ["/legal-notice", 0.1, "yearly"],
  ];
  const { services, profiles, projects } = await sitemapEntries();
  return [
    ...fixed.map(([path, priority, changeFrequency]) => ({ url: `${SITE_URL}${path}`, priority, changeFrequency })),
    ...CATEGORIES.map((c) => ({ url: `${SITE_URL}/categories/${c.slug}`, priority: 0.7, changeFrequency: "daily" as const })),
    ...services.map((s) => ({ url: `${SITE_URL}${s.path}`, lastModified: s.updatedAt, priority: 0.8, changeFrequency: "weekly" as const })),
    ...profiles.map((p) => ({ url: `${SITE_URL}${p.path}`, lastModified: p.updatedAt, priority: 0.6, changeFrequency: "weekly" as const })),
    ...projects.map((p) => ({ url: `${SITE_URL}${p.path}`, lastModified: p.updatedAt, priority: 0.5, changeFrequency: "daily" as const })),
  ];
}
