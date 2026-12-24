import { cacheLife } from "next/cache";
import { LIVE, SUPABASE_ANON_KEY, SUPABASE_URL } from "../backend";

/**
 * Public data for search engines: page titles, descriptions, the sitemap and structured data.
 * Read with the public key, so row level security returns only what any visitor may see
 * (published services, profiles that are not suspended, open public projects).
 * Results are cached on the server ("use cache") so search crawlers do not hit the database each time.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://mylance.in").replace(/\/$/, "");

/* eslint-disable @typescript-eslint/no-explicit-any */
async function rest(path: string): Promise<any[]> {
  if (!LIVE) return [];
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_ANON_KEY } });
    return r.ok ? ((await r.json()) as any[]) : [];
  } catch {
    return [];
  }
}

export interface PublicService { slug: string; title: string; description: string; category: string; updatedAt: string; priceMinor: number | null; currency: string; cover: string; seller: { name: string; username: string } | null }
export interface PublicProfile { username: string; name: string; headline: string; bio: string; country: string; skills: string[]; avatar: string; updatedAt: string; isFreelancer: boolean }
export interface PublicProject { id: string; title: string; description: string; category: string; updatedAt: string; minMinor: number; maxMinor: number; currency: string }

const mapService = (s: any): PublicService => {
  const prices = ((s.service_packages ?? []) as any[]).map((p) => Number(p.price_minor));
  return {
    slug: s.slug, title: s.title, description: s.description, category: s.category_slug, updatedAt: s.updated_at,
    priceMinor: prices.length ? Math.min(...prices) : null, currency: s.service_packages?.[0]?.currency ?? "EUR", cover: s.cover_url ?? "",
    seller: s.profiles ? { name: s.profiles.display_name, username: s.profiles.username } : null,
  };
};
const mapProfile = (p: any): PublicProfile => ({
  username: p.username, name: p.display_name, headline: p.headline, bio: p.bio, country: p.country, skills: p.skills ?? [],
  avatar: p.avatar_url ?? "", updatedAt: p.updated_at, isFreelancer: p.is_freelancer,
});
const mapProject = (p: any): PublicProject => ({
  id: p.id, title: p.title, description: p.description, category: p.category_slug ?? "", updatedAt: p.updated_at,
  minMinor: Number(p.budget_min_minor), maxMinor: Number(p.budget_max_minor), currency: p.currency,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

const SERVICE_FIELDS = "slug,title,description,category_slug,updated_at,cover_url,service_packages(price_minor,currency),profiles(display_name,username)";

export async function publicService(slug: string): Promise<PublicService | null> {
  "use cache";
  const rows = await rest(`services?select=${SERVICE_FIELDS}&slug=eq.${encodeURIComponent(slug)}&status=eq.published&moderation=eq.approved&limit=1`);
  return rows[0] ? mapService(rows[0]) : null;
}
export async function publicProfile(username: string): Promise<PublicProfile | null> {
  "use cache";
  const rows = await rest(`profiles?select=username,display_name,headline,bio,country,skills,avatar_url,updated_at,is_freelancer&username=eq.${encodeURIComponent(username)}&limit=1`);
  return rows[0] ? mapProfile(rows[0]) : null;
}
export async function publicProject(id: string): Promise<PublicProject | null> {
  "use cache";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await rest(`projects?select=id,title,description,category_slug,updated_at,budget_min_minor,budget_max_minor,currency&id=eq.${id}&status=eq.published&visibility=eq.public&limit=1`);
  return rows[0] ? mapProject(rows[0]) : null;
}
/**
 * Which lists have something in them. Links to an empty list are hidden, and come back by themselves
 * within about five minutes of the first published service, project or freelancer profile.
 * If the check fails, everything is shown.
 */
export interface HasContent { services: boolean; projects: boolean; freelancers: boolean }
export async function hasContent(): Promise<HasContent> {
  "use cache";
  // The layout uses this, so its lifetime applies to every page: refresh in the background every five
  // minutes, but always answer at once from the cache (a short "expire" would make quiet hours slow).
  cacheLife({ stale: 300, revalidate: 300, expire: 31_536_000 });
  if (!LIVE) return { services: true, projects: true, freelancers: true };
  const any = async (path: string) => {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}&limit=1`, { headers: { apikey: SUPABASE_ANON_KEY } });
      return !r.ok || ((await r.json()) as unknown[]).length > 0;
    } catch {
      return true;
    }
  };
  const [services, projects, freelancers] = await Promise.all([
    any("services?select=id&status=eq.published&moderation=eq.approved"),
    any("projects?select=id&status=eq.published&visibility=eq.public"),
    any("profiles?select=id&is_freelancer=eq.true&suspended=eq.false&headline=neq."),
  ]);
  return { services, projects, freelancers };
}
export async function sitemapEntries() {
  "use cache";
  const [services, profiles, projects] = await Promise.all([
    rest("services?select=slug,updated_at&status=eq.published&moderation=eq.approved&order=updated_at.desc&limit=5000"),
    rest("profiles?select=username,updated_at&is_freelancer=eq.true&order=updated_at.desc&limit=5000"),
    rest("projects?select=id,updated_at&status=eq.published&visibility=eq.public&order=updated_at.desc&limit=5000"),
  ]);
  return {
    services: services.map((s) => ({ path: `/services/${s.slug}`, updatedAt: s.updated_at as string })),
    profiles: profiles.map((p) => ({ path: `/freelancers/${p.username}`, updatedAt: p.updated_at as string })),
    projects: projects.map((p) => ({ path: `/projects/${p.id}`, updatedAt: p.updated_at as string })),
  };
}

/** Plain text for a meta description: one line, at most ~155 characters, cut at a word. */
export function snippet(text: string, max = 155): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length) + "…";
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so user text cannot close the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
