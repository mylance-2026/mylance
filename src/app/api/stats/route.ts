import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { botName, COUNTED_HOST, deviceOf, isCounted, pageGroup, sourceOf } from "@/lib/domain/stats";
import { countView } from "@/lib/server/stats";

const Body = z.object({
  path: z.string().startsWith("/").max(300),
  referrer: z.string().max(2000),
  utm: z.string().max(100),
  kind: z.enum(["person", "unsure", "bot"]),
  visit: z.boolean(),
});

/**
 * Receives one page view from components/visitor-stats.tsx and adds it to the daily totals.
 * The visitor's IP address is not read, and the browser string only decides phone or computer.
 */
export async function POST(request: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  if (request.headers.get("origin") !== `https://${COUNTED_HOST}`) return done;
  const raw = await request.text();
  if (raw.length > 4000) return done;
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return done; }
  const parsed = Body.safeParse(json);
  if (!parsed.success || !isCounted(parsed.data.path)) return done;
  const ua = request.headers.get("user-agent") ?? "";
  // Bots that give their name were already counted when they asked for the page (proxy.ts).
  if (botName(ua)) return done;
  const { path, referrer, utm, kind, visit } = parsed.data;
  await countView({ page: pageGroup(path), source: kind === "bot" ? "Automated browser" : sourceOf(referrer, utm), device: deviceOf(ua), kind, visit });
  return done;
}
