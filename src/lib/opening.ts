/**
 * "Opening soon" mode: visitors get the homepage and the legal pages, and can create an account that
 * opens nothing but its own page (EARLY_HOME). Admins use the whole site. Switched on and off in
 * next.config.ts and enforced in proxy.ts; the database has its own switch (migration 0012).
 */
export const OPENING_SOON = process.env.NEXT_PUBLIC_OPENING_SOON === "1";

export const INSTAGRAM = { url: "https://www.instagram.com/mylance.fr/", handle: "@mylance.fr" };

/** Where the owner logs in while the site is closed. Not linked anywhere. */
export const OWNER_LOGIN = "/owner";
/** The one page an account can use before the opening. */
export const EARLY_HOME = "/welcome";

/** Creating an account, confirming the email, logging in and choosing a new password. */
const ACCOUNT_PAGES = ["/signup", "/login", "/forgot-password", "/reset-password", "/auth/callback", EARLY_HOME];
const OPEN_PAGES = new Set(["/", OWNER_LOGIN, ...ACCOUNT_PAGES, "/terms", "/privacy", "/community-guidelines", "/legal-notice"]);
/** Called by Stripe, by scheduled jobs in the database, by the visitor counter, and to check a new password or delete one's own account. Each does its own checks. */
const OPEN_APIS = new Set(["/api/stripe/webhook", "/api/notify", "/api/order-files/cleanup", "/api/stats", "/api/password-check", "/api/account"]);

/** What everyone may open while the site is closed. Anything not listed is for admins only. */
export function openToAll(path: string): boolean {
  const p = path.replace(/\/+$/, "") || "/";
  return OPEN_PAGES.has(p) || OPEN_APIS.has(p) || /^\/opengraph-image(-[a-z0-9]+)?$/.test(p);
}
