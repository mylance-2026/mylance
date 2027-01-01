import { adminSupabase, stripe, StripeError } from "./stripe";

type Db = ReturnType<typeof adminSupabase>;
type Call = typeof stripe;
interface Due { id: string; order_id: string; provider_ref: string; refund_attempts: number; orders: { client_id: string } | null }

/**
 * Sends the money of refunded orders back to the client. The database decides which payments are due
 * (status refund_pending, migration 0021); this asks Stripe to refund each one in full and reports the
 * result. Called every minute by /api/notify. Running twice is harmless: Stripe gets the same key for
 * the same try, and never refunds more than was paid.
 */
export async function sendDueRefunds(db: Db, call: Call = stripe): Promise<number> {
  const { data } = await db.from("payments").select("id, order_id, provider_ref, refund_attempts, orders(client_id)")
    .eq("status", "refund_pending").eq("provider", "stripe").lte("refund_next_at", new Date().toISOString()).order("refund_next_at").limit(10);
  let sent = 0;
  for (const p of (data ?? []) as unknown as Due[]) {
    try {
      // Cards are recorded by payment ("pi_…"), bank transfers by checkout session.
      const card = p.provider_ref.startsWith("pi_");
      const intent = card ? p.provider_ref
        : (await call<{ payment_intent: string | null }>(`checkout/sessions/${encodeURIComponent(p.provider_ref)}`)).payment_intent;
      if (!intent) throw new StripeError("No payment found for this checkout.");
      // For a bank transfer Stripe may have to ask the client, by email, where to send the money.
      const email = card || !p.orders ? undefined : (await db.auth.admin.getUserById(p.orders.client_id)).data.user?.email;
      await call("refunds", { payment_intent: intent, instructions_email: email, metadata: { order_id: p.order_id } }, `refund-${p.id}-${p.refund_attempts}`);
    } catch (e) {
      // No answer from Stripe: try again next minute with the same key. A refusal is reported and tried again later.
      if (!(e instanceof StripeError)) continue;
      if (e.code !== "charge_already_refunded") {
        await db.rpc("finish_refund", { p_payment: p.id, p_ok: false, p_error: e.message });
        continue;
      }
    }
    await db.rpc("finish_refund", { p_payment: p.id, p_ok: true });
    sent++;
  }
  return sent;
}
