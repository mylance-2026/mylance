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

/** The same two totals for a price the client is considering, or for a budget from the lowest to the highest price. */
export function FeePreview({ prices, currency }: { prices: number[]; currency: string }) {
  const { db } = useSession();
  const s = db.settings, lowBps = s.clientFeeBps - (s.clientDiscountBps ?? 0);
  const range = (f: (price: number) => number) => [...new Set(prices.map((p) => money(f(p), currency)))].join(" to ");
  const rates = (f: (price: number) => string) => [...new Set(prices.map(f))].join(" or ");
  const fee = (p: number) => clientFees(p, s);
  return (
    <FeeChoice
      low={{ total: range((p) => p + fee(p).low), fee: range((p) => fee(p).low), rate: rates((p) => feeRate(p, fee(p).low, lowBps)) }}
      full={{ total: range((p) => p + fee(p).full), fee: range((p) => fee(p).full), rate: rates((p) => feeRate(p, fee(p).full, s.clientFeeBps)) }}
    />
  );
}

/** The fee rules in words, for when there is no price yet. */
export function FeeRules({ currency }: { currency: string }) {
  const { db } = useSession();
  const s = db.settings, m = (v: number) => money(v, currency);
  const min = s.clientMinFeeMinor ?? 0, small = s.clientSmallBelowMinor ?? 0, extra = s.clientSmallExtraMinor ?? 0, fullMin = s.clientFullMinFeeMinor ?? 0;
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
      <li><strong className="text-fg">{(s.clientFeeBps - (s.clientDiscountBps ?? 0)) / 100}%</strong> with a European card or a euro bank transfer{min > 0 && <>, at least {m(min)}{small > 0 && extra > 0 && <> ({m(min + extra)} under {m(small)})</>}</>}.</li>
      <li><strong className="text-fg">{s.clientFeeBps / 100}%</strong> standard fee with any other card{fullMin > 0 && <>, at least {m(fullMin)}</>}.</li>
      <li>What counts is the bank: a Visa or Mastercard from a European bank is a European card.</li>
    </ul>
  );
}
