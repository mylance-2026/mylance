/**
 * Which data layer the site runs on, decided at build time from Vercel's environment variables:
 * - LIVE: Supabase is configured (NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY).
 * - otherwise the browser-only preview layer in src/lib/demo, if NEXT_PUBLIC_DEMO_MODE=1.
 * Features move to Supabase one at a time; until a feature has moved, it says so in LIVE mode.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const LIVE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Only relative paths on this site, so a link can never send someone elsewhere after login. */
export const safeNext = (n: string | null | undefined, fallback = "/dashboard") =>
  n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
