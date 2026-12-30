import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { LIVE, SUPABASE_ANON_KEY, SUPABASE_URL } from "./lib/backend";
import { botName, COUNTED_HOST, deviceOf, isCounted, pageGroup } from "./lib/domain/stats";
import { countView } from "./lib/server/stats";
import { EARLY_HOME, OPENING_SOON, openToAll } from "./lib/opening";

/** Sends a visitor back to the homepage, or an early account to its own page, keeping only the tag that says which ad or flyer they came from. */
function closed(request: NextRequest, to = "/"): NextResponse {
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Mylance is not open yet." }, { status: 503 });
  const url = request.nextUrl.clone();
  const source = url.searchParams.get("utm_source");
  url.pathname = to;
  url.search = source ? `?${new URLSearchParams({ utm_source: source })}` : "";
  const read = request.method === "GET" || request.method === "HEAD";
  const response = NextResponse.redirect(url, read ? 307 : 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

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
  const adminsOnly = OPENING_SOON && !openToAll(request.nextUrl.pathname);
  if (!LIVE) return adminsOnly ? closed(request) : response;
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
  const { data } = await sb.auth.getUser();
  if (!adminsOnly) return response;
  // The database decides who is an admin, two-step login included. No clear yes means no.
  if (data.user && (await sb.rpc("is_admin")).data === true) return response;
  const back = closed(request, data.user ? EARLY_HOME : "/");
  response.cookies.getAll().forEach((c) => back.cookies.set(c));
  return back;
}

/**
 * Skipped only for the build's own files, the pictures at the top of the site and the ones used in emails.
 * Not for every address that ends in ".png": /freelancers/x.png is a page, and must follow the rules above.
 */
export const config = {
  matcher: ["/((?!_next/static|_next/image|robots.txt$|sitemap.xml$|[^/]+\\.(?:png|jpg|jpeg|svg|webp|ico)$|email/[^/]+\\.(?:png|jpg|jpeg)$).*)"],
};
