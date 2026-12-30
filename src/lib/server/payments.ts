import type { adminSupabase } from "./stripe";

type Db = ReturnType<typeof adminSupabase>;
export type Settled = "paid" | "ignored" | "review" | "retry";

/**
 * Records money that Stripe confirmed and starts the order. Called by the webhook and by the payment
 * form, sometimes for the same payment at the same moment, so doing it twice changes nothing.
 * `discountMinor` comes from metadata that only our server writes; it is still checked against the order.
 */
export async function settlePayment(db: Db, p: { orderId: string; ref: string; paidMinor: number; currency: string; discountMinor: number; how: string }): Promise<Settled> {
  const read = () => db.from("orders").select("id, status, currency, base_minor, client_fee_minor, client_discount_minor").eq("id", p.orderId).maybeSingle();
  const { data: order, error } = await read();
  if (error) return "retry";
  if (!order) return "ignored";
  const expected = Number(order.base_minor) + Number(order.client_fee_minor) - p.discountMinor;
  const discountOk = p.discountMinor === 0 || p.discountMinor === Number(order.client_discount_minor);
  if (!discountOk || p.currency.toUpperCase() !== String(order.currency).toUpperCase() || p.paidMinor !== expected) {
    await db.from("audit_logs").insert({ action: "payment.amount_mismatch", entity: "order", entity_id: p.orderId, detail: { paid: p.paidMinor, currency: p.currency, expected, discount: p.discountMinor, ref: p.ref } });
    return "review";
  }
  const { data: before, error: beforeError } = await db.from("payments").select("status").eq("provider", "stripe").eq("provider_ref", p.ref).maybeSingle();
  if (beforeError) return "retry";
  const known = before && !["created", "pending", "failed"].includes(before.status);
  if (!known) {
    const { error: payError } = await db.from("payments").upsert(
      { order_id: p.orderId, provider: "stripe", provider_ref: p.ref, status: "succeeded", amount_minor: expected, currency: order.currency },
      { onConflict: "provider,provider_ref" },
    );
    if (payError) return "retry";
  }
  if (order.status !== "pending_payment") {
    if (known) return "paid";
    // Paid twice, or paid after cancelling: the money is recorded above, and an admin must look at it.
    await db.from("audit_logs").insert({ action: "payment.order_not_pending", entity: "order", entity_id: p.orderId, detail: { status: order.status, ref: p.ref } });
    return "review";
  }
  const { error: discountError } = await db.from("orders").update({ discount_applied: p.discountMinor > 0 }).eq("id", p.orderId).eq("status", "pending_payment");
  if (discountError) return "retry";
  const { error: moveError } = await db.rpc("system_order_transition", { p_order: p.orderId, p_to: "payment_confirmed", p_note: p.how });
  if (!moveError) return "paid";
  // The other caller may have confirmed it in between.
  const { data: now } = await read();
  return now && now.status !== "pending_payment" ? "paid" : "retry";
}
