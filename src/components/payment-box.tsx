"use client";

import { useEffect, useRef, useState } from "react";
import { CreditCard, Landmark } from "lucide-react";
import { LIVE } from "@/lib/backend";
import { checkout, payOrderLocal, refreshOrders } from "@/lib/data";
import type { OrderRec } from "@/lib/demo/store";
import { feeRate } from "@/lib/domain/fees";
import { money } from "@/lib/format";
import { useResult } from "./toast";

/** The few parts of Stripe.js used here. The script must come from js.stripe.com, so there is no package for it. */
interface StripeError { message?: string }
interface CardForm { submit(): Promise<{ error?: StripeError }>; create(type: "payment", options: object): { mount(el: HTMLElement): void; destroy(): void; on(event: "ready" | "loaderror", fn: () => void): void } }
interface StripeJs {
  elements(options: object): CardForm;
  createConfirmationToken(o: { elements: CardForm; params?: object }): Promise<{ error?: StripeError; confirmationToken?: { id: string } }>;
  handleNextAction(o: { clientSecret: string }): Promise<{ error?: StripeError }>;
}
declare global { interface Window { Stripe?: (key: string) => StripeJs } }

const SRC = "https://js.stripe.com/endive/stripe.js";
let loading: Promise<void> | null = null;
function loadStripe(): Promise<void> {
  if (window.Stripe) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; s.remove(); reject(new Error("blocked")); };
    document.head.append(s);
  });
  return loading;
}

type Way = "card" | "bank";
interface Price { european: boolean; full: number; saved: number; total: number; brand: string; last4: string }
type PayAnswer = { status: "paid" | "waiting" } | { status: "check"; intent: string; secret: string };

/**
 * Where a client pays for an order. The fee is announced in full, with the discount for European cards
 * and bank transfers beside it; the exact total for the card is always shown before it is charged.
 */
export function PaymentBox({ order: o }: { order: OrderRec }) {
  const toast = useResult();
  const [way, setWay] = useState<Way>("card");
  const [price, setPrice] = useState<{ token: string; card: Price } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [ready, setReady] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const stripe = useRef<{ js: StripeJs; form: CardForm } | null>(null);

  const cur = o.currency;
  const full = o.baseMinor + o.clientFeeMinor;
  const saved = o.clientDiscountMinor ?? 0;
  const fee = feeRate(o.baseMinor, o.clientFeeMinor, o.clientFeeBps);
  const low = feeRate(o.baseMinor, o.clientFeeMinor - saved, o.clientFeeBps - (o.clientDiscountBps ?? 0));

  useEffect(() => {
    if (!LIVE || way !== "card") return;
    let gone = false;
    let field: { destroy(): void } | null = null;
    void (async () => {
      const r = await checkout<{ key: string; full: number; currency: string }>({ orderId: o.id, step: "start" });
      if (gone) return;
      if (!r.ok) return setNote(r.error);
      try { await loadStripe(); } catch { return setNote("The card form could not load. Check your connection or ad blocker, then reload the page."); }
      if (gone || !holder.current || !window.Stripe) return;
      const js = window.Stripe(r.data.key);
      const dark = getComputedStyle(document.documentElement).colorScheme.includes("dark");
      const form = js.elements({ mode: "payment", amount: r.data.full, currency: r.data.currency, allowedPaymentMethodTypes: ["card"], appearance: { theme: dark ? "night" : "stripe" } });
      // Wallets and Link show a total before we know the card, so only the card form is offered.
      const element = form.create("payment", { wallets: { applePay: "never", googlePay: "never", link: "never" } });
      element.on("ready", () => setReady(true));
      element.on("loaderror", () => setNote("The card form could not load. Please reload the page."));
      element.mount(holder.current);
      field = element;
      stripe.current = { js, form };
    })();
    return () => { gone = true; field?.destroy(); stripe.current = null; setReady(false); };
  }, [way, o.id]);

  const run = async (work: () => Promise<string | void>) => {
    setBusy(true); setNote("");
    try { setNote((await work()) ?? ""); } catch { setNote("Something went wrong. Please try again."); } finally { setBusy(false); }
  };
  const choose = (w: Way) => { setWay(w); setPrice(null); setNote(""); };

  const seeTotal = () => run(async () => {
    const s = stripe.current;
    if (!s) return "The card form is still loading.";
    const { error: bad } = await s.form.submit();
    if (bad) return bad.message;
    const { error, confirmationToken } = await s.js.createConfirmationToken({ elements: s.form, params: { return_url: window.location.href } });
    if (error || !confirmationToken) return error?.message ?? "This card could not be read.";
    const r = await checkout<Price>({ orderId: o.id, step: "price", token: confirmationToken.id });
    if (!r.ok) return r.error;
    setPrice({ token: confirmationToken.id, card: r.data });
  });
  const pay = () => run(async () => {
    if (!price) return;
    let r = await checkout<PayAnswer>({ orderId: o.id, step: "pay", token: price.token, total: price.card.total });
    if (r.ok && r.data.status === "check") {
      const { intent, secret } = r.data;
      const { error } = await stripe.current!.js.handleNextAction({ clientSecret: secret });
      if (error) { setPrice(null); return error.message; }
      r = await checkout<PayAnswer>({ orderId: o.id, step: "check", intent });
    }
    if (!r.ok) { setPrice(null); return r.error; }
    if (r.data.status === "paid") toast({ ok: true, data: undefined }, "Payment confirmed. Your freelancer can start.");
    await refreshOrders();
    if (r.data.status !== "paid") return "Your bank is still confirming the payment. This page updates by itself; please do not pay again.";
  });
  const bank = () => run(async () => {
    if (!LIVE) { await toast(payOrderLocal(o.id, true), "Test payment confirmed."); return; }
    const r = await checkout<{ url: string }>({ orderId: o.id, step: "bank" });
    if (!r.ok) return r.error;
    window.location.assign(r.data.url);
  });
  const example = (european: boolean) => setPrice({ token: "", card: { european, full, saved: european ? saved : 0, total: full - (european ? saved : 0), brand: "Example card", last4: "4242" } });
  const payExample = () => run(async () => { await toast(payOrderLocal(o.id, price!.card.european), "Test payment confirmed."); });

  return (
    <div className="space-y-4">
      <div className="text-sm">
        <p>Service fee: <strong>{money(o.clientFeeMinor, cur)} ({fee})</strong>. Total: <strong>{money(full, cur)}</strong>.</p>
        {saved > 0 && <p className="mt-1">Pay with a <strong>European card or a bank transfer</strong> and the fee is only {money(o.clientFeeMinor - saved, cur)} ({low}): you save {money(saved, cur)} and pay <strong>{money(full - saved, cur)}</strong>.</p>}
      </div>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">How do you want to pay?</legend>
        {([["card", "Card", saved ? `${money(full - saved, cur)} with a European card` : money(full, cur), CreditCard], ["bank", "Bank transfer in euros", money(full - saved, cur), Landmark]] as const).map(([id, title, sub, Icon]) => (
          <label key={id} className="card flex cursor-pointer items-center gap-3 p-3 text-sm has-[:checked]:border-primary">
            <input type="radio" name="way" checked={way === id} disabled={busy} onChange={() => choose(id)} />
            <Icon size={18} aria-hidden /><span><span className="block font-medium">{title}</span><span className="text-muted">{sub}</span></span>
          </label>
        ))}
      </fieldset>

      {way === "card" && (
        <>
          {/* Stays on the page while the total is shown, because Stripe still needs the form. */}
          <div className={price ? "hidden" : "space-y-3"}>
            {LIVE ? (
              <><div ref={holder} />{ready && <button type="button" className="btn-primary" disabled={busy} onClick={seeTotal}>{busy ? "Checking…" : "See my total"}</button>}</>
            ) : (
              <><p className="text-sm text-muted">Preview: no real card is used. Choose an example.</p>
                <div className="flex flex-wrap gap-3"><button type="button" className="btn-secondary" onClick={() => example(true)}>European card</button><button type="button" className="btn-secondary" onClick={() => example(false)}>Card from outside Europe</button></div></>
            )}
          </div>
          {price && (
            <div className="space-y-3 rounded-2xl border border-line p-4 text-sm" aria-live="polite">
              <p className="text-muted"><span className="capitalize">{price.card.brand}</span> ending in {price.card.last4}</p>
              <dl className="space-y-2">
                <div className="flex justify-between"><dt className="text-muted">Price</dt><dd>{money(o.baseMinor, cur)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Service fee ({fee})</dt><dd>{money(price.card.full - o.baseMinor, cur)}</dd></div>
                {price.card.saved > 0 && <div className="flex justify-between"><dt className="text-muted">European card discount</dt><dd>−{money(price.card.saved, cur)}</dd></div>}
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>You pay</dt><dd>{money(price.card.total, cur)}</dd></div>
              </dl>
              {!price.card.european && saved > 0 && <p>This card was not issued in Europe, so the {money(saved, cur)} discount does not apply. To get it, use a European card or a bank transfer.</p>}
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-primary" disabled={busy} onClick={LIVE ? pay : payExample}>{busy ? "Paying…" : `Pay ${money(price.card.total, cur)}`}</button>
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => { setPrice(null); setNote(""); }}>Use another card</button>
                {!price.card.european && saved > 0 && <button type="button" className="btn-secondary" disabled={busy} onClick={() => choose("bank")}>Pay by bank transfer</button>}
              </div>
            </div>
          )}
        </>
      )}
      {way === "bank" && (
        <div className="space-y-3 text-sm">
          <p className="text-muted">You get the bank details on Stripe&apos;s secure page. Send exactly {money(full - saved, cur)} in euros, by SEPA transfer. The order starts when the money arrives, which can take a few working days. Your bank may charge its own fee.</p>
          <button type="button" className="btn-primary" disabled={busy} onClick={bank}>{busy ? "Opening…" : "Get the bank details"}</button>
        </div>
      )}
      {note && <p role="alert" className="text-sm text-danger">{note}</p>}
      <p className="text-xs text-muted">You pay in euros. If your card uses another currency, your bank may add its own exchange fee. The freelancer starts once the payment is confirmed.</p>
    </div>
  );
}
