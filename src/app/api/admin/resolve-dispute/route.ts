import { NextResponse, type NextRequest } from "next/server";
import { LIVE } from "@/lib/backend";
import { serverSupabase } from "@/lib/supabase/server";
import { adminSupabase, stripe, stripeConfigured } from "@/lib/server/stripe";

/**
 * Settles a dispute. With the outcome "refunded", the client's card payment is refunded through
 * Stripe first; the order is only marked refunded once Stripe has accepted the refund.
 * The database function resolve_dispute checks again that the caller is an admin and logs it.
 */
export async function POST(request: NextRequest) {
  if (!LIVE) return NextResponse.json({ error: "Not available in preview." }, { status: 503 });
  const { disputeId, outcome } = (await request.json().catch(() => ({}))) as { disputeId?: string; outcome?: string };
  if (!disputeId || !["completed", "refunded", "cancelled"].includes(outcome ?? "")) return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const sb = await serverSupabase();
  const { data: isAdmin } = await sb.rpc("is_admin");
  if (isAdmin !== true) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const { data: dispute } = await sb.from("disputes").select("id, order_id, status").eq("id", disputeId).maybeSingle();
  if (!dispute || dispute.status !== "open") return NextResponse.json({ error: "This dispute is already settled." }, { status: 409 });

  if (outcome === "refunded") {
    const { data: payments } = await sb.from("payments").select("id, provider, provider_ref, status, amount_minor").eq("order_id", dispute.order_id).eq("status", "succeeded");
    for (const p of payments ?? []) {
      if (p.provider !== "stripe") continue;
      if (!stripeConfigured()) return NextResponse.json({ error: "Stripe is not configured, so the card payment cannot be refunded from here." }, { status: 503 });
      try {
        // Cards are recorded by payment ("pi_…"), bank transfers by checkout session.
        const intent = String(p.provider_ref).startsWith("pi_") ? p.provider_ref
          : (await stripe<{ payment_intent: string | null }>(`checkout/sessions/${encodeURIComponent(p.provider_ref)}`)).payment_intent;
        if (!intent) throw new Error("No payment found for this checkout.");
        await stripe("refunds", { payment_intent: intent, metadata: { order_id: dispute.order_id, dispute_id: dispute.id } }, `refund-${dispute.id}`);
      } catch (e) {
        return NextResponse.json({ error: `Stripe refused the refund: ${e instanceof Error ? e.message : "unknown error"}` }, { status: 502 });
      }
      await adminSupabase().from("payments").update({ status: "refund_pending" }).eq("id", p.id);
    }
  }
  const { error } = await sb.rpc("resolve_dispute", { p_dispute: disputeId, p_outcome: outcome });
  if (error) return NextResponse.json({ error: "The refund was sent, but the order could not be updated. Check the dispute again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
