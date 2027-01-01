import { NextResponse, type NextRequest } from "next/server";
import { LIVE } from "@/lib/backend";
import { mailConfigured, sendRecoveryCodes, sendRecoveryUsed } from "@/lib/server/mail";
import { hashCode, makeCodes } from "@/lib/server/recovery";
import { adminSupabase } from "@/lib/server/stripe";
import { serverSupabase } from "@/lib/supabase/server";

/**
 * Recovery codes for two-step login. Every call is about the signed-in person only.
 * - new:   makes a fresh set, emails it and returns it once (needs a session that passed two-step login)
 * - saved: remembers that the person downloaded the set
 * - use:   the way in without the phone: a right code removes the lost authenticator app from the account
 * - off:   forgets the codes once two-step login is off
 */
const answer = (body: object, status = 200) => NextResponse.json(body, { status });
const MIN_GAP_MS = 30_000;

async function signedIn() {
  if (!LIVE || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const sb = await serverSupabase();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: level } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  const on = (data.user.factors ?? []).some((f) => f.status === "verified");
  return { user: data.user, on, passed: on && level?.currentLevel === "aal2" };
}

export async function GET() {
  const me = await signedIn();
  if (!me) return answer({ error: "Please log in first." }, 401);
  const { data, error } = await adminSupabase().from("recovery_codes").select("saved_at").eq("user_id", me.user.id).maybeSingle();
  if (error) return answer({ error: "Could not check your recovery codes." }, 500);
  return answer({ made: Boolean(data), saved: Boolean(data?.saved_at) });
}

export async function POST(request: NextRequest) {
  const me = await signedIn();
  if (!me) return answer({ error: "Please log in first." }, 401);
  const body = (await request.json().catch(() => null)) as { action?: unknown; code?: unknown } | null;
  const db = adminSupabase();
  const id = me.user.id;

  if (body?.action === "use") {
    if (!me.on) return answer({ ok: true });
    if (typeof body.code !== "string" || body.code.length > 60) return answer({ error: "Enter one of your recovery codes." }, 400);
    const { data: result, error } = await db.rpc("check_recovery_code", { p_user: id, p_hash: hashCode(id, body.code) });
    if (error) return answer({ error: "Could not check that code. Please try again." }, 500);
    if (result === "locked") return answer({ error: "Too many wrong codes. Wait 15 minutes and try again." }, 429);
    if (result !== "ok") return answer({ error: "That recovery code is not right. Check it and try again." }, 400);
    for (const f of me.user.factors ?? []) {
      const { error: failed } = await db.auth.admin.mfa.deleteFactor({ userId: id, id: f.id });
      if (failed) return answer({ error: "Could not remove the old phone. Please try again." }, 500);
    }
    await db.from("recovery_codes").delete().eq("user_id", id);
    // Tell the owner of the account, in case it was someone else.
    if (me.user.email && mailConfigured()) await sendRecoveryUsed(me.user.email).catch(() => undefined);
    return answer({ ok: true });
  }

  if (body?.action === "off") {
    if (me.on) return answer({ error: "Two-step login is still on." }, 409);
    const { error } = await db.from("recovery_codes").delete().eq("user_id", id);
    return error ? answer({ error: "Could not remove the old recovery codes." }, 500) : answer({ ok: true });
  }

  if (!me.passed) return answer({ error: "Enter your login code first, then try again." }, 403);

  if (body?.action === "saved") {
    const { error } = await db.from("recovery_codes").update({ saved_at: new Date().toISOString() }).eq("user_id", id);
    return error ? answer({ error: "Could not save that." }, 500) : answer({ ok: true });
  }

  if (body?.action === "new") {
    const { data: last } = await db.from("recovery_codes").select("created_at").eq("user_id", id).maybeSingle();
    if (last && Date.now() - Date.parse(last.created_at) < MIN_GAP_MS) return answer({ error: "You just made new codes. Wait half a minute and try again." }, 429);
    const codes = makeCodes();
    const { error } = await db.from("recovery_codes").upsert({
      user_id: id, hashes: codes.map((c) => hashCode(id, c)), created_at: new Date().toISOString(), saved_at: null, fails: 0, locked_until: null,
    });
    if (error) return answer({ error: "Could not make recovery codes. Please try again." }, 500);
    let emailed = false;
    if (me.user.email && mailConfigured()) emailed = await sendRecoveryCodes(me.user.email, codes).then(() => true, () => false);
    return answer({ codes, emailed });
  }
  return answer({ error: "Unknown request." }, 400);
}
