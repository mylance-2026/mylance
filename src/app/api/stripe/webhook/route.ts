import { NextResponse, type NextRequest } from "next/server";
import { adminSupabase, stripeConfigured, verifyStripeSignature } from "@/lib/server/stripe";

/**
 * Stripe calls this when a payment finishes. Only a correctly signed event marks an order as
 * paid; each event is recorded once (payment_events is unique per Stripe event id), so retries are harmless.
 */
type Session = { id: string; payment_status: string; amount_total: number; currency: string; metadata?: { order_id?: string }; payment_intent?: string; currency_conversion?: { amount_total: number; source_currency: string } };

export async function POST(request: NextRequest) {
  if (!stripeConfigured()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const raw = await request.text();
  if (!verifyStripeSignature(raw, request.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET!))
    return NextResponse.json({ error: "bad signature" }, { status: 400 });

  const event = JSON.parse(raw) as { id: string; type: string; data: { object: Session } };
  const db = adminSupabase();
  const { error: dup } = await db.from("payment_events").insert({ provider: "stripe", provider_event_id: event.id, payload: event });
  if (dup?.code === "23505") return NextResponse.json({ received: true, duplicate: true });
  if (dup) return NextResponse.json({ error: "could not record event" }, { status: 500 });

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object;
    const orderId = s.metadata?.order_id;
    if (s.payment_status !== "paid" || !orderId) return NextResponse.json({ received: true });
    const { data: order } = await db.from("orders").select("id, status, currency, base_minor, client_fee_minor").eq("id", orderId).maybeSingle();
    if (!order) return NextResponse.json({ received: true, note: "unknown order" });
    // Adaptive Pricing is off, but if it is ever switched on in the Dashboard, currency_conversion holds the EUR side.
    const paidEur = s.currency_conversion ? s.currency_conversion.amount_total : s.amount_total;
    const paidCur = (s.currency_conversion ? s.currency_conversion.source_currency : s.currency).toUpperCase();
    const expected = Number(order.base_minor) + Number(order.client_fee_minor);
    if (paidCur !== String(order.currency).toUpperCase() || paidEur !== expected) {
      await db.from("audit_logs").insert({ action: "payment.amount_mismatch", entity: "order", entity_id: orderId, detail: { paidEur, paidCur, expected } });
      return NextResponse.json({ received: true, note: "amount mismatch, held for review" });
    }
    await db.from("payments").upsert(
      { order_id: orderId, provider: "stripe", provider_ref: s.id, status: "succeeded", amount_minor: expected, currency: order.currency },
      { onConflict: "provider,provider_ref" },
    );
    if (order.status === "pending_payment") {
      const { error } = await db.rpc("system_order_transition", { p_order: orderId, p_to: "payment_confirmed", p_note: "paid by card" });
      if (error) return NextResponse.json({ error: "could not confirm order" }, { status: 500 });
    }
  }
  return NextResponse.json({ received: true });
}
