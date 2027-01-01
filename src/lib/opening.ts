/**
 * "Opening soon" mode: visitors only get the homepage, the legal pages and a link to Instagram,
 * while admins use the whole site. Switched on and off in next.config.ts; enforced in proxy.ts.
 */
export const OPENING_SOON = process.env.NEXT_PUBLIC_OPENING_SOON === "1";

export const INSTAGRAM = { url: "https://www.instagram.com/mylance.fr/", handle: "@mylance.fr" };

/** Where the owner logs in while the site is closed. Not linked anywhere; other accounts get no further. */
export const OWNER_LOGIN = "/owner";

const OPEN_PAGES = new Set(["/", OWNER_LOGIN, "/terms", "/privacy", "/community-guidelines", "/legal-notice"]);
/** Called by Stripe, by scheduled jobs in the database, by the visitor counter and by someone logging in without their phone. Each does its own checks. */
const OPEN_APIS = new Set(["/api/stripe/webhook", "/api/notify", "/api/order-files/cleanup", "/api/stats", "/api/two-step"]);

/** What everyone may open while the site is closed. Anything not listed is for admins only. */
export function openToAll(path: string): boolean {
  const p = path.replace(/\/+$/, "") || "/";
  return OPEN_PAGES.has(p) || OPEN_APIS.has(p) || /^\/opengraph-image(-[a-z0-9]+)?$/.test(p);
}
