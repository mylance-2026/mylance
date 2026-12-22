import { NextResponse, type NextRequest } from "next/server";
import { LIVE } from "@/lib/backend";
import { serverSupabase } from "@/lib/supabase/server";
import { adminSupabase, stripe, stripeConfigured } from "@/lib/server/stripe";

/**
 * Starts a Stripe Checkout payment for one of the signed-in client's orders. The amount comes
 * from the order in the database (price + client fee frozen when it was placed), never from the browser.
 * Clients pay in their own currency through Stripe's Adaptive Pricing; Mylance receives EUR.
 */
export async function POST(request: NextRequest) {
  if (!LIVE || !stripeConfigured()) return NextResponse.json({ error: "Card payments are being connected. Your order is saved." }, { status: 503 });
  const { orderId } = (await request.json().catch(() => ({}))) as { orderId?: string };
  if (typeof orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(orderId)) return NextResponse.json({ error: "Missing order." }, { status: 400 });

  const sb = await serverSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  const { data: order } = await sb.from("orders").select("id, client_id, title, status, currency, base_minor, client_fee_minor").eq("id", orderId).maybeSingle();
  if (!order || order.client_id !== auth.user.id) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.status !== "pending_payment") return NextResponse.json({ error: "This order is already paid or closed." }, { status: 409 });

  const amount = Number(order.base_minor) + Number(order.client_fee_minor);
  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment",
    client_reference_id: order.id,
    customer_email: auth.user.email,
    line_items: { 0: { quantity: 1, price_data: { currency: String(order.currency).toLowerCase(), unit_amount: amount, product_data: { name: order.title.slice(0, 250) } } } },
    metadata: { order_id: order.id },
    payment_intent_data: { metadata: { order_id: order.id }, description: `Mylance order ${order.id}` },
    adaptive_pricing: { enabled: true },
    success_url: `${origin}/dashboard/orders/${order.id}?paid=1`,
    cancel_url: `${origin}/dashboard/orders/${order.id}`,
  }, `checkout-${order.id}-${amount}`).catch((e: unknown) => {
    // Stripe's own message can describe our account, so it goes to the server log only.
    console.error("checkout failed", order.id, e instanceof Error ? e.message : e);
    return null;
  });
  if (!session) return NextResponse.json({ error: "The payment page could not be opened. Please try again." }, { status: 502 });

  const admin = adminSupabase();
  await admin.from("payments").upsert(
    { order_id: order.id, provider: "stripe", provider_ref: session.id, status: "pending", amount_minor: amount, currency: order.currency },
    { onConflict: "provider,provider_ref" },
  );
  return NextResponse.json({ url: session.url });
}
