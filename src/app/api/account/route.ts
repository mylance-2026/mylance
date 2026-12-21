import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { LIVE, SUPABASE_URL } from "@/lib/backend";
import { serverSupabase } from "@/lib/supabase/server";

/**
 * Deletes the signed-in person's account. Deleting a login needs Supabase's secret key, which
 * only exists on the server (SUPABASE_SERVICE_ROLE_KEY in Vercel), never in the browser.
 */
export async function DELETE() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!LIVE || !secret) return NextResponse.json({ error: "Account deletion is not available yet." }, { status: 503 });
  const sb = await serverSupabase();
  const { data } = await sb.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  const id = data.user.id;
  const { data: verified } = await sb.rpc("mfa_ok");
  if (verified === false) return NextResponse.json({ error: "Enter your two-step code first, then try again." }, { status: 403 });

  const { count } = await sb
    .from("orders")
    .select("id", { count: "exact", head: true })
    .or(`client_id.eq.${id},freelancer_id.eq.${id}`)
    .not("status", "in", "(completed,cancelled,refunded)");
  if (count && count > 0) return NextResponse.json({ error: "Finish or cancel your active orders before deleting your account." }, { status: 409 });

  const admin = createClient(SUPABASE_URL, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) {
    // Past orders, payments and reviews must be kept for the records, so those accounts are closed by hand.
    return NextResponse.json({ error: "Your account has order history we must keep. Contact us and we will close it for you." }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
