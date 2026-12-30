"use client";

import { useState } from "react";
import Link from "next/link";
import { CreditCard, RotateCcw } from "lucide-react";
import type { Db, User } from "@/lib/demo/store";
import { BASE_CURRENCY as CUR } from "@/lib/domain/money";
import { buckets, inRange, percent, rangeOf, spendingOf, type RangeId } from "@/lib/domain/wallet";
import { label, nice } from "@/lib/format";
import { MoneyChart } from "./money-chart";
import { day, Line, MoneyRow, More, PAGE, Panel, periodName, RangePicker, Trend } from "./parts";

const eur = (minor: number) => nice(minor, CUR);

/** What a client sees: kept simple on purpose. How much was spent, on what, and what still needs paying. */
export function SpendingView({ db, user, now }: { db: Db; user: User; now: Date }) {
  const [range, setRange] = useState<RangeId>("1y");
  const [limit, setLimit] = useState(PAGE);
  const s = spendingOf(db, user.id);
  const first = s.moves.reduce<string | undefined>((m, x) => (!m || x.at < m ? x.at : m), undefined);
  const r = rangeOf(range, now, first);
  const rows = s.payments.filter((p) => inRange(p.at, r.from));
  const sum = (from: Date | null, to?: Date) => s.moves.filter((m) => inRange(m.at, from, to)).reduce((t, m) => t + m.in, 0);
  const spent = sum(r.from);
  const period = periodName(range);

  if (s.payments.length === 0 && s.toPay.length === 0)
    return (
      <section className="card px-6 py-12 text-center">
        <p className="text-sm text-muted">You have spent</p>
        <p className="mt-1 text-5xl font-bold tracking-tight">{eur(0)}</p>
        <p className="mx-auto mt-4 max-w-md text-sm text-muted">When you pay for an order, it shows here with the price, the service fee and where your money is.</p>
        <Link href="/explore" className="btn-primary mt-6">Find a service</Link>
      </section>
    );

  return (
    <div className="space-y-4 sm:space-y-6">
      {s.toPay.length > 0 && (
        <Panel title="Waiting for your payment" note="The freelancer starts once you have paid.">
          <ul className="divide-y divide-line">{s.toPay.map(({ order: o, who, total }) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{o.title}</span><span className="text-xs text-muted">{who}</span></span>
              <span className="flex items-center gap-4"><strong className="tabular-nums">{o.clientDiscountMinor ? `${eur(total - o.clientDiscountMinor)} or ${eur(total)}` : eur(total)}</strong><Link href={`/dashboard/orders/${o.id}`} className="btn-primary">Review and pay</Link></span>
            </li>
          ))}</ul>
        </Panel>
      )}
      <RangePicker value={range} onChange={(v) => { setRange(v); setLimit(PAGE); }} />
      <section className="card p-4 sm:p-6">
        <h2 className="text-sm text-muted">{range === "all" ? "You have spent in total" : `You spent in the last ${period}`}</h2>
        <p className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{eur(spent)}</p>
        <div className="mb-5 mt-1"><Trend now={spent} before={r.prevFrom ? sum(r.prevFrom, r.from) : null} period={period} neutral /></div>
        <MoneyChart data={buckets(s.moves, r.from, now, r.bars)} unit={r.bars} kind="bars" currency={CUR} label="What you spent over time" inLabel="Spent" />
      </section>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Tile k="For work in progress" v={eur(s.inProgress)} note="Goes to the freelancer when you approve the work." />
        <Tile k="Refunded to you" v={eur(s.refunded)} note="Not counted in what you spent." />
      </dl>
      <Panel title="Your payments" note="Open one to see the price and the fee.">
        {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted">No payments in this period.</p> : (
          <ul className="divide-y divide-line">{rows.slice(0, limit).map((p) => (
            <MoneyRow key={p.id} icon={p.refunded ? <RotateCcw size={18} /> : <CreditCard size={18} />} title={p.title} sub={`${day(p.at)} · to ${p.who}`} amount={eur(p.total)}
              tone={p.refunded ? "text-muted line-through" : "text-fg"} amountNote={p.refunded ? "Refunded" : label(p.orderStatus)}>
              <dl className="space-y-2">
                <Line k="Price of the work" v={eur(p.price)} />
                <Line k="Mylance service fee" hint={percent(p.fee, p.price)} v={`+${eur(p.fee)}`} />
                <Line k={p.refunded ? "Refunded to you" : "You paid"} v={eur(p.total)} strong />
              </dl>
              <Link href={`/dashboard/orders/${p.orderId}`} className="mt-3 inline-block text-xs text-accent hover:underline">Open the order</Link>
            </MoneyRow>
          ))}</ul>
        )}
        <More hidden={rows.length - limit} onClick={() => setLimit(rows.length)} />
      </Panel>
      <p className="text-xs text-muted">Prices are in euros. If your card uses another currency, your bank may add its own exchange fee.</p>
    </div>
  );
}

function Tile({ k, v, note }: { k: string; v: string; note: string }) {
  return <div className="card p-5"><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 text-2xl font-bold">{v}<span className="mt-1 block text-xs font-normal text-muted">{note}</span></dd></div>;
}
