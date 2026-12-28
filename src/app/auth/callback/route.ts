import { NextResponse, type NextRequest } from "next/server";
import { LIVE, safeNext } from "@/lib/backend";
import { serverSupabase } from "@/lib/supabase/server";

/**
 * Where the links in Supabase's emails land (confirm your email, reset your password).
 * Exchanges the one-time code for a session, then continues to `next` on this site.
 * The code only works in the browser that asked for it. Opened elsewhere (a mail app, another device), the
 * email is confirmed all the same, so the person is asked to log in rather than told that the link failed.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  if (LIVE && code) {
    const sb = await serverSupabase();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  const link = code && next !== "/reset-password" ? "confirmed" : "expired";
  return NextResponse.redirect(new URL(`/login?link=${link}`, url.origin));
}
