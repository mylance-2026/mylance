import { NextResponse, type NextRequest } from "next/server";
import { settlePayment, type Settled } from "@/lib/server/payments";
import { adminSupabase, stripeConfigured, verifyStripeSignature } from "@/lib/server/stripe";

/**
 * Stripe calls this when a payment finishes. Only a correctly signed event marks an order as
 * paid; each event is recorded once (payment_events is unique per Stripe event id), so retries are harmless.
 * Bank transfers arrive as checkout sessions; cards as payment intents marked flow=card by /api/checkout.
 * The endpoint in Stripe must send: checkout.session.completed, checkout.session.async_payment_succeeded, payment_intent.succeeded.
 */
type Meta = { order_id?: string; discount_minor?: string; flow?: string };
type Session = { id: string; payment_status: string; amount_total: number; currency: string; metadata?: Meta };
type Intent = { id: string; amount_received: number; currency: string; metadata?: Meta };

export async function POST(request: NextRequest) {
  if (!stripeConfigured()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const raw = await request.text();
  if (!verifyStripeSignature(raw, request.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET!))
    return NextResponse.json({ error: "bad signature" }, { status: 400 });

  const event = JSON.parse(raw) as { id: string; type: string; data: { object: unknown } };
  const db = adminSupabase();
  const { error: dup } = await db.from("payment_events").insert({ provider: "stripe", provider_event_id: event.id, payload: event });
  if (dup?.code === "23505") return NextResponse.json({ received: true, duplicate: true });
  if (dup) return NextResponse.json({ error: "could not record event" }, { status: 500 });

  let result: Settled = "ignored";
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object as Session;
    if (s.payment_status === "paid" && s.metadata?.order_id)
      result = await settlePayment(db, { orderId: s.metadata.order_id, ref: s.id, paidMinor: s.amount_total, currency: s.currency, discountMinor: Number(s.metadata.discount_minor ?? 0), how: "paid by bank transfer" });
  } else if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object as Intent;
    if (pi.metadata?.flow === "card" && pi.metadata.order_id)
      result = await settlePayment(db, { orderId: pi.metadata.order_id, ref: pi.id, paidMinor: pi.amount_received, currency: pi.currency, discountMinor: Number(pi.metadata.discount_minor ?? 0), how: "paid by card" });
  }
  if (result === "retry") {
    // Forget the event when handling it fails, so Stripe's retry is processed instead of skipped as a duplicate.
    await db.from("payment_events").delete().eq("provider", "stripe").eq("provider_event_id", event.id);
    return NextResponse.json({ error: "could not record payment" }, { status: 500 });
  }
  return NextResponse.json({ received: true, result });
}
