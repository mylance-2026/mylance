import { NextResponse } from "next/server";
import { adminSupabase, stripeConfigured } from "@/lib/server/stripe";
import { sendDueRefunds } from "@/lib/server/refunds";
import { mailConfigured, sendAdminAlert, sendNotificationEmail } from "@/lib/server/mail";
import { SITE_URL } from "@/lib/server/public-data";

/**
 * Sends the refunds that are due, the alerts to the owner and the notification emails that are still pending. Called every minute by a scheduled job
 * in the database (pg_cron). It takes no input: anyone calling it can only make already-due emails
 * go out sooner, and each notification is emailed at most once (emailed_at / email_skipped).
 */
const MESSAGE_QUIET_MINUTES = 15;
/** The address is public, so repeated calls within a few seconds do nothing. */
const MIN_GAP_MS = 20_000;
let lastRun = 0;

/** Disputes, reports, contact messages, payout requests, services to approve and payment problems. */
async function sendAdminAlerts(db: ReturnType<typeof adminSupabase>) {
  const { data } = await db.from("admin_alerts").select("id, text, body, reply_to, href").is("emailed_at", null)
    .gte("created_at", new Date(Date.now() - 7 * 24 * 3600_000).toISOString()).order("id").limit(10);
  for (const a of data ?? []) {
    const { data: claimed } = await db.from("admin_alerts").update({ emailed_at: new Date().toISOString() }).eq("id", a.id).is("emailed_at", null).select("id");
    if (!claimed?.length) continue;
    try {
      await sendAdminAlert(a.text, a.body, `${SITE_URL}${a.href}`, a.reply_to);
    } catch {
      await db.from("admin_alerts").update({ emailed_at: null }).eq("id", a.id);
    }
  }
}

export async function POST() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !(mailConfigured() || stripeConfigured())) return NextResponse.json({ skipped: "not configured" });
  if (Date.now() - lastRun < MIN_GAP_MS) return NextResponse.json({ ok: true });
  lastRun = Date.now();
  const db = adminSupabase();
  if (stripeConfigured()) await sendDueRefunds(db).catch(() => 0);
  if (!mailConfigured()) return NextResponse.json({ ok: true });
  await sendAdminAlerts(db);
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data: pending } = await db
    .from("notifications")
    .select("id, user_id, text, href, created_at")
    .is("emailed_at", null)
    .eq("email_skipped", false)
    .gte("created_at", since)
    .order("created_at")
    .limit(40);
  for (const n of pending ?? []) {
    // Claim it first, so two runs never send the same email.
    const { data: claimed } = await db.from("notifications").update({ emailed_at: new Date().toISOString() }).eq("id", n.id).is("emailed_at", null).select("id");
    if (!claimed?.length) continue;
    const skip = async () => { await db.from("notifications").update({ emailed_at: null, email_skipped: true }).eq("id", n.id); };

    const { data: profile } = await db.from("profiles").select("display_name, email_notifications, suspended").eq("id", n.user_id).maybeSingle();
    if (!profile || !profile.email_notifications || profile.suspended) { await skip(); continue; }
    // One email per conversation every 15 minutes, however many messages arrive.
    if (n.text.startsWith("New message")) {
      const { count } = await db.from("notifications").select("id", { count: "exact", head: true })
        .eq("user_id", n.user_id).eq("href", n.href).neq("id", n.id)
        .gte("emailed_at", new Date(Date.now() - MESSAGE_QUIET_MINUTES * 60_000).toISOString());
      if (count) { await skip(); continue; }
    }
    const { data: user } = await db.auth.admin.getUserById(n.user_id);
    const email = user?.user?.email;
    if (!email || !user.user?.email_confirmed_at) { await skip(); continue; }
    const href = typeof n.href === "string" && n.href.startsWith("/") && !n.href.startsWith("//") ? n.href : "/dashboard/notifications";
    try {
      await sendNotificationEmail(email, profile.display_name, n.text, `${SITE_URL}${href}`, `${SITE_URL}/dashboard/settings`);
    } catch {
      // Leave it pending for the next run (within 24 hours).
      await db.from("notifications").update({ emailed_at: null }).eq("id", n.id);
    }
  }
  return NextResponse.json({ ok: true });
}
