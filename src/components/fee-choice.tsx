"use client";

import { useSession } from "@/lib/demo/store";
import { clientFees, feeRate } from "@/lib/domain/fees";
import { money } from "@/lib/format";

interface Side { total: string; fee: string; rate: string }

/**
 * The two totals a client can pay. The full fee is always named as the standard one and the lower
 * one as a discount: French law allows a discount for a way of paying, not an extra charge for one.
 */
export function FeeChoice({ low, full }: { low: Side; full: Side }) {
  const row = (title: string, s: Side, main: boolean) => (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-2xl border p-3 ${main ? "border-primary" : "border-line"}`}>
      <dt><span className="block font-medium">{title}</span><span className="text-muted">Service fee {s.fee} ({s.rate})</span></dt>
      <dd className={`shrink-0 font-bold ${main ? "text-base" : ""}`}>{s.total}</dd>
    </div>
  );
  return (
    <div className="mt-4 text-sm first:mt-0">
      <dl className="space-y-2">
        {row("European card or bank transfer", low, true)}
        {row("Any other card", full, false)}
      </dl>
      <p className="mt-2 text-xs text-muted">The second line is the standard fee. European cards and euro bank transfers get a discount. What counts is the bank: a Visa or Mastercard from a European bank is a European card.</p>
    </div>
  );
}

/** What a client would pay for a price they are considering, or for a budget from the lowest to the highest price. */
export function FeePreview({ prices, currency }: { prices: number[]; currency: string }) {
  const { db } = useSession();
  const s = db.settings;
  const range = (f: (price: number) => number) => [...new Set(prices.map((p) => money(f(p), currency)))].join(" to ");
  const side = (key: "low" | "full"): Side => ({
    total: range((p) => p + clientFees(p, s)[key]),
    fee: range((p) => clientFees(p, s)[key]),
    rate: [...new Set(prices.map((p) => { const f = clientFees(p, s); return feeRate(p, f[key], s.clientFeeBps - (key === "low" ? f.discountBps : 0)); }))].join(" or "),
  });
  if (prices.some((p) => { const f = clientFees(p, s); return f.full > f.low; })) return <FeeChoice low={side("low")} full={side("full")} />;
  const from = s.clientDiscountFromMinor ?? 0, one = side("full");
  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-2xl border border-primary p-3">
        <p><span className="block font-medium">Any card or bank transfer</span><span className="text-muted">Service fee {one.fee} ({one.rate})</span></p>
        <strong className="text-base">{one.total}</strong>
      </div>
      {from > 0 && (s.clientDiscountBps ?? 0) > 0 && <p className="mt-2 text-xs text-muted">From {money(from, currency)}, the fee is {(s.clientFeeBps - (s.clientDiscountBps ?? 0)) / 100}% with a European card or a euro bank transfer.</p>}
    </div>
  );
}

/** The fee rules in words, for when there is no price yet. */
export function FeeRules({ currency }: { currency: string }) {
  const { db } = useSession();
  const s = db.settings, m = (v: number) => money(v, currency);
  const min = s.clientMinFeeMinor ?? 0, small = s.clientSmallBelowMinor ?? 0, extra = s.clientSmallExtraMinor ?? 0, from = s.clientDiscountFromMinor ?? 0;
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
      <li><strong className="text-fg">{(s.clientFeeBps - (s.clientDiscountBps ?? 0)) / 100}%</strong> with a European card or a euro bank transfer{from > 0 && <>, for prices from {m(from)}</>}.</li>
      <li><strong className="text-fg">{s.clientFeeBps / 100}%</strong> standard fee {from > 0 && <>under {m(from)}, or </>}with any other card.</li>
      {min > 0 && <li>The fee is at least {m(min)}{small > 0 && extra > 0 && <>, or {m(min + extra)} under {m(small)}</>}.</li>}
      <li>What counts is the bank: a Visa or Mastercard from a European bank is a European card.</li>
    </ul>
  );
}
