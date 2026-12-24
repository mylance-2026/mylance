/**
 * Which data layer the site runs on, decided at build time from Vercel's environment variables:
 * - LIVE: Supabase is configured (NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY).
 * - otherwise the browser-only preview layer in src/lib/demo, if NEXT_PUBLIC_DEMO_MODE=1.
 * Features move to Supabase one at a time; until a feature has moved, it says so in LIVE mode.
 */
// PREVIEW BRANCH ONLY: never connects to the real database, whatever the environment says.
export const SUPABASE_URL: string = "";
export const SUPABASE_ANON_KEY: string = "";
export const LIVE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Only relative paths on this site, so a link can never send someone elsewhere after login. */
export const safeNext = (n: string | null | undefined, fallback = "/home") => {
  // Browsers drop tabs and line breaks inside addresses and read "\\" as "/", so refuse them all.
  if (!n || !n.startsWith("/") || n.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(n)) return fallback;
  try {
    return new URL(n, "https://site.invalid").origin === "https://site.invalid" ? n : fallback;
  } catch {
    return fallback;
  }
};
