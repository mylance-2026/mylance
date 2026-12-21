import { NextResponse, type NextRequest } from "next/server";

/**
 * Looks up leaked passwords in Have I Been Pwned's free list. It receives only the first five
 * characters of a password's SHA-1 fingerprint and returns every leaked fingerprint that starts with
 * them, so neither Mylance nor the list learns the password. Asked from here so that the visitor's
 * IP address is not passed on.
 */
export async function GET(request: NextRequest) {
  const prefix = request.nextUrl.searchParams.get("prefix") ?? "";
  if (!/^[0-9A-F]{5}$/.test(prefix)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  try {
    const r = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(String(r.status));
    // Padding lines have a count of 0 and mean nothing.
    const lines = (await r.text()).split(/\r?\n/).filter((l) => l && !l.endsWith(":0"));
    return new NextResponse(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  } catch {
    return NextResponse.json({ error: "Unavailable." }, { status: 503 });
  }
}
