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
  // Forget the event when handling it fails, so Stripe's retry is processed instead of skipped as a duplicate.
  const retryLater = async (error: string) => {
    await db.from("payment_events").delete().eq("provider", "stripe").eq("provider_event_id", event.id);
    return NextResponse.json({ error }, { status: 500 });
  };

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object;
    const orderId = s.metadata?.order_id;
    if (s.payment_status !== "paid" || !orderId) return NextResponse.json({ received: true });
    const { data: order, error: readError } = await db.from("orders").select("id, status, currency, base_minor, client_fee_minor").eq("id", orderId).maybeSingle();
    if (readError) return retryLater("could not read order");
    if (!order) return NextResponse.json({ received: true, note: "unknown order" });
    // With Adaptive Pricing the customer may pay in another currency; currency_conversion holds the EUR side.
    const paidEur = s.currency_conversion ? s.currency_conversion.amount_total : s.amount_total;
    const paidCur = (s.currency_conversion ? s.currency_conversion.source_currency : s.currency).toUpperCase();
    const expected = Number(order.base_minor) + Number(order.client_fee_minor);
    if (paidCur !== String(order.currency).toUpperCase() || paidEur !== expected) {
      await db.from("audit_logs").insert({ action: "payment.amount_mismatch", entity: "order", entity_id: orderId, detail: { paidEur, paidCur, expected } });
      return NextResponse.json({ received: true, note: "amount mismatch, held for review" });
    }
    const { error: payError } = await db.from("payments").upsert(
      { order_id: orderId, provider: "stripe", provider_ref: s.id, status: "succeeded", amount_minor: expected, currency: order.currency },
      { onConflict: "provider,provider_ref" },
    );
    if (payError) return retryLater("could not record payment");
    if (order.status === "pending_payment") {
      const { error } = await db.rpc("system_order_transition", { p_order: orderId, p_to: "payment_confirmed", p_note: "paid by card" });
      if (error) return retryLater("could not confirm order");
    } else {
      // Paid twice, or paid after cancelling: the money is recorded above, and an admin must look at it.
      await db.from("audit_logs").insert({ action: "payment.order_not_pending", entity: "order", entity_id: orderId, detail: { status: order.status, session: s.id } });
    }
  }
  return NextResponse.json({ received: true });
}
