import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { LIVE, SUPABASE_ANON_KEY, SUPABASE_URL } from "./lib/backend";
import { botName, COUNTED_HOST, deviceOf, isCounted, pageGroup } from "./lib/domain/stats";
import { countView } from "./lib/server/stats";

/**
 * Runs before each page request. With Supabase connected it refreshes the visitor's session
 * cookies, so a signed-in person stays signed in when their short-lived access token expires.
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  // One address for search engines: send www.mylance.in to mylance.in, keeping the path.
  const host = request.headers.get("host") ?? "";
  if (host.toLowerCase() === "www.mylance.in") {
    const url = request.nextUrl.clone();
    url.host = "mylance.in";
    url.protocol = "https:";
    url.port = "";
    return NextResponse.redirect(url, 308);
  }
  // Bots rarely run the page's scripts, so the ones that give their name are counted here.
  const ua = request.headers.get("user-agent") ?? "";
  const bot = botName(ua);
  if (bot && host.toLowerCase() === COUNTED_HOST && request.method === "GET" && isCounted(request.nextUrl.pathname)) {
    event.waitUntil(countView({ page: pageGroup(request.nextUrl.pathname), source: bot, device: deviceOf(ua), kind: "bot", visit: false }));
  }
  let response = NextResponse.next({ request });
  if (!LIVE) return response;
  const sb = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await sb.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.png|apple-icon.png|favicon.ico|logo.png|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
