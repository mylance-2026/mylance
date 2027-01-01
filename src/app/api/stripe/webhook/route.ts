import { NextResponse, type NextRequest } from "next/server";
import { settlePayment, type Settled } from "@/lib/server/payments";
import { adminSupabase, stripeConfigured, verifyStripeSignature } from "@/lib/server/stripe";

/**
 * Stripe calls this when a payment finishes. Only a correctly signed event marks an order as
 * paid; each event is recorded once (payment_events is unique per Stripe event id), so retries are harmless.
 * Bank transfers arrive as checkout sessions; cards as payment intents marked flow=card by /api/checkout.
 * When a client's bank takes a card payment back ("dispute" in Stripe), the earnings are put on hold and the owner is told.
 * The endpoint in Stripe must send: checkout.session.completed, checkout.session.async_payment_succeeded, payment_intent.succeeded,
 * charge.dispute.created, charge.dispute.closed, refund.failed.
 */
type Meta = { order_id?: string; discount_minor?: string; flow?: string };
type Session = { id: string; payment_status: string; amount_total: number; currency: string; metadata?: Meta };
type Intent = { id: string; amount_received: number; currency: string; metadata?: Meta };
type Dispute = { id: string; payment_intent: string | null; status: string; reason: string; amount: number; currency: string; evidence_details?: { due_by?: number | null } };
type Refund = { id: string; payment_intent: string | null; failure_reason?: string; metadata?: Meta };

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
  } else if (event.type === "charge.dispute.created" || event.type === "charge.dispute.closed") {
    const d = event.data.object as Dispute;
    const due = d.evidence_details?.due_by;
    const { error } = await db.rpc("record_chargeback", {
      p_ref: d.payment_intent ?? d.id,
      // "warning_closed" ends a question from the bank that never became a claim.
      p_state: event.type === "charge.dispute.created" ? "opened" : d.status === "lost" ? "lost" : "won",
      p_detail: { stripe_dispute: d.id, reason: d.reason, amount: d.amount, currency: d.currency, ...(due ? { answer_before: new Date(due * 1000).toISOString().slice(0, 10) } : {}) },
    });
    result = error ? "retry" : "review";
  } else if (event.type === "refund.failed") {
    const r = event.data.object as Refund;
    const { error } = await db.from("audit_logs").insert({ action: "payment.refund_failed", entity: "order", entity_id: r.metadata?.order_id ?? "unknown", detail: { stripe_refund: r.id, payment: r.payment_intent, error: r.failure_reason ?? "the bank sent the money back" } });
    result = error ? "retry" : "review";
  }
  if (result === "retry") {
    // Forget the event when handling it fails, so Stripe's retry is processed instead of skipped as a duplicate.
    await db.from("payment_events").delete().eq("provider", "stripe").eq("provider_event_id", event.id);
    return NextResponse.json({ error: "could not record payment" }, { status: 500 });
  }
  return NextResponse.json({ received: true, result });
}
