/** Rules for the visitor statistics: which page, where from, which device, person or bot. No personal data. */
export type StatKind = "person" | "unsure" | "bot";
export interface StatRow { page: string; source: string; device: "phone" | "computer"; kind: StatKind; visit: boolean }

/** Only the real site is counted, not previews or a developer's computer. */
export const COUNTED_HOST = "mylance.in";
/** Set in the visitor's browser when they ask not to be counted (button on the privacy page). */
export const NO_STATS_KEY = "mylance:no-stats";

const PAGES = new Set([
  "/", "/explore", "/projects", "/projects/new", "/freelancers", "/categories", "/how-it-works", "/pricing", "/about", "/why-mylance",
  "/trust-and-safety", "/faq", "/contact", "/terms", "/privacy", "/community-guidelines", "/legal-notice", "/login", "/signup", "/onboarding",
  "/forgot-password", "/reset-password", "/verify-email",
]);

/** Account areas are private, so they are never counted. */
export const isCounted = (path: string) => !/^\/(dashboard|home|welcome|admin|api|auth)(\/|$)/.test(path);

/** Detail pages are grouped, and unknown addresses become "Other", so the list stays short. */
export function pageGroup(path: string): string {
  const p = path.replace(/\/+$/, "") || "/";
  if (PAGES.has(p) || /^\/categories\/[a-z]{1,30}$/.test(p)) return p;
  if (/^\/services\/[^/]+\/checkout$/.test(p)) return "Checkout";
  if (/^\/services\/[^/]+$/.test(p)) return "A service";
  if (/^\/freelancers\/[^/]+$/.test(p)) return "A freelancer profile";
  if (/^\/projects\/[^/]+$/.test(p)) return "A project";
  return "Other";
}

/** A ?utm_source= tag wins (flyers, ads); otherwise the site that linked here. Never the full address. */
export function sourceOf(referrer: string, utm: string): string {
  const tag = utm.trim().toLowerCase();
  if (/^[a-z0-9][a-z0-9 ._-]{0,39}$/.test(tag)) return tag;
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (host && host !== COUNTED_HOST && host.length <= 60) return host;
  } catch {
    // No referrer, or not an address.
  }
  return "Direct";
}

const NAMED_BOT = /\b(googlebot|google-inspectiontool|bingbot|yandexbot|baiduspider|duckduckbot|applebot|gptbot|oai-searchbot|chatgpt-user|claudebot|perplexitybot|ccbot|bytespider|amazonbot|petalbot|ahrefsbot|semrushbot|mj12bot|dotbot|facebookexternalhit|meta-externalagent|linkedinbot|twitterbot|whatsapp|telegrambot|discordbot|slackbot|uptimerobot|censysinspect|headlesschrome|curl|wget|python-requests|go-http-client|axios|node-fetch|okhttp)\b/i;

/** The bot's name when the browser string gives it away, otherwise null. */
export function botName(ua: string): string | null {
  if (!ua.trim()) return "No name given";
  const named = NAMED_BOT.exec(ua);
  if (named) return named[1].toLowerCase();
  return /bot\b|crawl|spider|scrap|scan|headless|preview|monitor|python|java\/|libwww|http-?client/i.test(ua) ? "Other bot" : null;
}

export const deviceOf = (ua: string): StatRow["device"] => (/mobi|android|iphone|ipad/i.test(ua) ? "phone" : "computer");
