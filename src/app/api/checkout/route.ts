import { NextResponse, type NextRequest } from "next/server";
import { LIVE } from "@/lib/backend";
import { isEuropeanCard } from "@/lib/domain/fees";
import { settlePayment } from "@/lib/server/payments";
import { adminSupabase, stripe, stripeConfigured } from "@/lib/server/stripe";
import { serverSupabase } from "@/lib/supabase/server";

type Token = { id: string; payment_method_preview?: { type: string; card?: { country: string | null; brand: string; last4: string } } };
type Intent = { id: string; status: string; client_secret: string; amount: number; amount_received: number; currency: string; metadata?: { order_id?: string; discount_minor?: string; flow?: string } };

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const NOT_READY = "Card payments are being connected. Your order is saved.";
const cardsReady = () => LIVE && stripeConfigured() && Boolean(process.env.STRIPE_PUBLISHABLE_KEY);

/**
 * Pays for one of the signed-in client's orders. Every amount comes from the order in the database
 * (price, full fee and discount, frozen when it was placed), never from the browser. Steps:
 *   { orderId, step: "start" }                    the public key for Stripe's card form
 *   { orderId, step: "price", token }             what this card pays: Stripe says which country issued it
 *   { orderId, step: "pay", token, total }        charges the card, if the total is the one the client saw
 *   { orderId, step: "check", intent }            after the bank's extra check, asks Stripe if it was paid
 *   { orderId, step: "bank" }                     a Stripe page with the details for a euro bank transfer
 */
export async function POST(request: NextRequest) {
  if (!LIVE || !stripeConfigured()) return fail(NOT_READY, 503);
  const body = (await request.json().catch(() => ({}))) as { orderId?: string; step?: string; token?: string; total?: number; intent?: string };
  const { orderId, step } = body;
  if (typeof orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(orderId)) return fail("Missing order.", 400);

  const sb = await serverSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return fail("Please log in first.", 401);
  const { data: order } = await sb.from("orders").select("id, client_id, title, status, currency, base_minor, client_fee_minor, client_discount_minor, freelancer_id").eq("id", orderId).maybeSingle();
  if (!order || order.client_id !== auth.user.id) return fail("Order not found.", 404);

  if (step === "check") {
    if (typeof body.intent !== "string" || !/^pi_\w+$/.test(body.intent)) return fail("Missing payment.", 400);
    const pi = await stripe<Intent>(`payment_intents/${body.intent}`).catch(() => null);
    if (!pi || pi.metadata?.order_id !== order.id || pi.metadata?.flow !== "card") return fail("Payment not found.", 404);
    return finish(pi, order.id);
  }
  if (order.status !== "pending_payment") return fail("This order is already paid or closed.", 409);
  // A freelancer suspended after the order was placed must not be paid. Row level security hides suspended profiles.
  const { data: seller, error: sellerError } = await sb.from("profiles").select("id").eq("id", order.freelancer_id).eq("suspended", false).maybeSingle();
  if (!seller && !sellerError) return fail("This freelancer is no longer on Mylance, so the order can't be paid. You have not been charged.", 409);

  const full = Number(order.base_minor) + Number(order.client_fee_minor);
  const discount = Number(order.client_discount_minor);
  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const back = `${origin}/dashboard/orders/${order.id}`;
  const currency = String(order.currency).toLowerCase();

  if (step === "bank") {
    const amount = full - discount;
    const session = await (async () => {
      // Stripe needs a customer to know whose transfer arrived.
      const customer = await stripe<{ id: string }>("customers", { email: auth.user.email, metadata: { order_id: order.id } }, `customer-${order.id}`);
      return stripe<{ id: string; url: string }>("checkout/sessions", {
        mode: "payment",
        customer: customer.id,
        client_reference_id: order.id,
        allowed_payment_method_types: { 0: "customer_balance" },
        payment_method_options: { customer_balance: { funding_type: "bank_transfer", bank_transfer: { type: "eu_bank_transfer", eu_bank_transfer: { country: "FR" } } } },
        line_items: { 0: { quantity: 1, price_data: { currency, unit_amount: amount, product_data: { name: order.title.slice(0, 250) } } } },
        metadata: { order_id: order.id, discount_minor: discount },
        payment_intent_data: { metadata: { order_id: order.id }, description: `Mylance order ${order.id}` },
        adaptive_pricing: { enabled: false },
        success_url: `${back}?paid=1`,
        cancel_url: back,
      }, `bank-${order.id}-${amount}-${new Date().toISOString().slice(0, 10)}`);
    })().catch(log(order.id));
    if (!session) return fail("The bank transfer page could not be opened. Please try again.", 502);
    await remember(order.id, session.id, amount, order.currency);
    return NextResponse.json({ url: session.url });
  }

  if (!cardsReady()) return fail(NOT_READY, 503);
  if (step === "start") return NextResponse.json({ key: process.env.STRIPE_PUBLISHABLE_KEY, full, currency });

  if ((step !== "price" && step !== "pay") || typeof body.token !== "string" || !/^ctoken_\w+$/.test(body.token)) return fail("Bad request.", 400);
  const token = await stripe<Token>(`confirmation_tokens/${body.token}`).catch(log(order.id));
  const card = token?.payment_method_preview?.type === "card" ? token.payment_method_preview.card : undefined;
  if (!token || !card) return fail("This card could not be read. Please enter it again.", 400);
  const european = isEuropeanCard(card.country);
  const saved = european ? discount : 0;
  const total = full - saved;
  if (step === "price") return NextResponse.json({ european, full, saved, total, brand: card.brand, last4: card.last4 });
  if (body.total !== total) return fail("The price changed. Please check the total again.", 409);

  // Thieves test stolen card numbers on small orders, so tries are limited (8 an hour, 15 a day).
  const { data: mayTry, error: tryError } = await adminSupabase().rpc("try_card", { p_user: auth.user.id });
  if (tryError) return fail("The payment could not go through. Please try again.", 502);
  if (mayTry !== true) return fail("Too many card tries. Please wait an hour, or pay by bank transfer.", 429);

  let refused = "";
  const pi = await stripe<Intent>("payment_intents", {
    amount: total, currency, confirm: true, confirmation_token: token.id, allowed_payment_method_types: { 0: "card" },
    // Asks the card's bank to check it is really its owner (3D Secure) whenever the card allows it. Usually invisible;
    // for a card that passed, a later "stolen card" claim is normally the bank's loss, not ours.
    payment_method_options: { card: { request_three_d_secure: "any" } },
    return_url: back, receipt_email: auth.user.email, description: `Mylance order ${order.id}`,
    metadata: { order_id: order.id, discount_minor: saved, flow: "card" },
  }, `card-${order.id}-${token.id}`).catch((e: unknown) => { refused = e instanceof Error ? e.message : ""; return log(order.id)(e); });
  // For a refused card, Stripe's message is written for the person paying ("Your card was declined.").
  if (!pi) return fail(/card/i.test(refused) ? refused : "The payment could not go through. Please try again.", 402);
  await remember(order.id, pi.id, total, order.currency);
  return finish(pi, order.id);
}

const log = (orderId: string) => (e: unknown) => {
  // Stripe's own message can describe our account, so it goes to the server log only.
  console.error("checkout failed", orderId, e instanceof Error ? e.message : e);
  return null;
};

/** Keeps a trace of a payment that was started. Never overwrites one already recorded. */
async function remember(orderId: string, ref: string, amount: number, currency: string) {
  await adminSupabase().from("payments").upsert(
    { order_id: orderId, provider: "stripe", provider_ref: ref, status: "pending", amount_minor: amount, currency },
    { onConflict: "provider,provider_ref", ignoreDuplicates: true },
  );
}

async function finish(pi: Intent, orderId: string) {
  if (pi.status === "requires_action") return NextResponse.json({ status: "check", intent: pi.id, secret: pi.client_secret });
  if (pi.status === "processing") return NextResponse.json({ status: "waiting" });
  if (pi.status !== "succeeded") return fail("The card was not accepted. Please try again or use another one.", 402);
  // If this fails, Stripe's webhook finishes the job a moment later.
  const done = await settlePayment(adminSupabase(), {
    orderId, ref: pi.id, paidMinor: pi.amount_received, currency: pi.currency, discountMinor: Number(pi.metadata?.discount_minor ?? 0), how: "paid by card",
  });
  return NextResponse.json({ status: done === "paid" ? "paid" : "waiting" });
}
