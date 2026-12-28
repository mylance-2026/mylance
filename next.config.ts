import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
const supabase = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const supabaseWs = supabase.replace(/^http/, "ws");

/**
 * What a page may load and talk to. Pages are prerendered and cached, so scripts cannot carry a
 * per-request nonce and inline ones stay allowed; everything else is limited to this site, Supabase
 * and the exchange-rate feed. When a feature needs a new outside address, add it here.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase}`,
  `media-src 'self' blob: ${supabase}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabaseWs} https://open.er-api.com${dev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].map((d) => d.trim()).join("; ");

/**
 * "Opening soon": visitors see the homepage and the legal pages and can create an account; admins use the
 * whole site (rules in src/lib/opening.ts). To open Mylance to everyone, set this to false AND switch off
 * "opening_soon" in the database (see supabase/migrations/0012_early_signup.sql), or accounts stay blocked.
 * Vercel previews and local development always show the full site.
 */
const OPENING_SOON = true;
const openingSoon = OPENING_SOON /* PREVIEW BRANCH ONLY: closed on Vercel too */;

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_OPENING_SOON: openingSoon ? "1" : "" },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
