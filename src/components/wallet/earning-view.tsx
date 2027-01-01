"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Check } from "lucide-react";
import { balanceOf, requestPayout } from "@/lib/data";
import { HOLD_DAYS } from "@/lib/domain/deadlines";
import type { Db, PayoutAccount, User } from "@/lib/demo/store";
import { BASE_CURRENCY as CUR, toMinorUnits } from "@/lib/domain/money";
import { buckets, earningsOf, inRange, percent, rangeOf, type EarningTx, type PayoutTx, type RangeId, type WalletTx } from "@/lib/domain/wallet";
import { nice } from "@/lib/format";
import { useLocalEstimate } from "@/lib/fx";
import { StatusBadge } from "@/components/cards";
import { useResult } from "@/components/toast";
import { Field } from "@/components/ui";
import { MoneyChart } from "./money-chart";
import { PayoutDetailsForm, PayoutTarget } from "./payout-details";
import { Choice, day, Line, MoneyRow, More, PAGE, Panel, periodName, RangePicker, Trend } from "./parts";

const eur = (minor: number) => nice(minor, CUR);
const isEarning = (t: WalletTx): t is EarningTx => t.kind === "earning";
const isPayout = (t: WalletTx): t is PayoutTx => t.kind === "payout";
const total = <T,>(list: T[], f: (t: T) => number) => list.reduce((s, t) => s + f(t), 0);

/** What a freelancer sees: the balance over time, what is on its way, and every movement with its fees. */
export function EarningView({ db, user, now }: { db: Db; user: User; now: Date }) {
  const [range, setRange] = useState<RangeId>("30d");
  const [chart, setChart] = useState<"balance" | "earned">("balance");
  const [show, setShow] = useState<"all" | "earning" | "payout">("all");
  const [limit, setLimit] = useState(PAGE);
  const b = balanceOf(db, user.id, CUR);
  const estimate = useLocalEstimate(b.available, user.country);
  const w = earningsOf(db, user.id, CUR, now);

  const first = [...w.moves, ...w.earned].reduce<string | undefined>((m, x) => (!m || x.at < m ? x.at : m), undefined);
  const r = rangeOf(range, now, first);
  const unit = chart === "balance" ? r.line : r.bars;
  const data = buckets(chart === "balance" ? w.moves : w.earned, r.from, now, unit);
  const inside = w.txs.filter((t) => inRange(t.at, r.from));
  const earned = inside.filter(isEarning);
  const earnedNow = total(earned, (t) => t.net);
  const earnedBefore = r.prevFrom ? total(w.txs.filter(isEarning).filter((t) => inRange(t.at, r.prevFrom, r.from)), (t) => t.net) : null;
  const period = periodName(range);
  const rows = inside.filter((t) => show === "all" || t.kind === show);
  const started = w.txs.length > 0;
  const hold = db.settings.payoutHoldDays ?? HOLD_DAYS;
  const account = db.payoutAccounts.find((a) => a.userId === user.id);

  return (
    <div className="space-y-4 sm:space-y-6">
      <RangePicker value={range} onChange={(v) => { setRange(v); setLimit(PAGE); }} />

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="card min-w-0 p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm text-muted">{chart === "balance" ? "Balance you can withdraw" : range === "all" ? "Earned in total" : `Earned in the last ${period}`}</h2>
              <p className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{eur(chart === "balance" ? b.available : earnedNow)}</p>
              {chart === "balance" && estimate && b.available > 0 && <p className="mt-1 text-sm text-accent">{estimate} at today&apos;s rate</p>}
              {chart === "earned" && <div className="mt-1"><Trend now={earnedNow} before={earnedBefore} period={period} /></div>}
            </div>
            <Choice label="Chart" options={[["balance", "Balance"], ["earned", "Earned"]] as const} value={chart} onChange={setChart} />
          </div>
          {started ? (
            <MoneyChart data={data} unit={unit} kind={chart === "balance" ? "line" : "bars"} currency={CUR} label={chart === "balance" ? "Your balance over time" : "What you earned over time"} inLabel="Earned" outLabel={chart === "balance" ? "Withdrawn" : undefined} />
          ) : <FirstMoney />}
        </section>

        <div className="space-y-4 sm:space-y-6">
          <PayoutForm available={b.available} hold={hold} account={account} country={user.country} />
          <dl className="card divide-y divide-line px-5 py-1">
            <Fact k="Being cleared" v={eur(b.clearing)} note={`Ready ${hold} days after approval`} />
            {b.contested > 0 && <Fact k="On hold" v={eur(b.contested)} note="The client's bank is questioning the payment" />}
            <Fact k="On its way to you" v={eur(b.pending)} note={`${w.incoming.length} active ${w.incoming.length === 1 ? "order" : "orders"}`} />
            <Fact k="Payout requested" v={eur(b.requested)} note="Being checked by Mylance" />
            <Fact k="Already paid out" v={eur(b.paidOut)} note="Since you joined" />
          </dl>
        </div>
      </div>

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-2">
        <Incoming incoming={w.incoming} unpaid={w.unpaid} />
        <Split earned={earned} payouts={inside.filter(isPayout)} />
      </div>

      <Panel title="Transactions" note="Open one to see how the amount was worked out."
        action={<Choice label="Transactions" options={[["all", "All"], ["earning", "Earned"], ["payout", "Payouts"]] as const} value={show} onChange={(v) => { setShow(v); setLimit(PAGE); }} />}>
        {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted">{started ? "Nothing in this period." : "Every payment you earn and every payout will be listed here."}</p> : (
          <ul className="divide-y divide-line">{rows.slice(0, limit).map((t) => (isEarning(t) ? <EarningRow key={t.id} t={t} /> : <PayoutRow key={t.id} t={t} />))}</ul>
        )}
        <More hidden={rows.length - limit} onClick={() => setLimit(rows.length)} />
      </Panel>
    </div>
  );
}

function Fact({ k, v, note }: { k: string; v: string; note: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3.5">
      <dt className="text-sm">{k}<span className="block text-xs text-muted">{note}</span></dt>
      <dd className="text-lg font-semibold">{v}</dd>
    </div>
  );
}

function FirstMoney() {
  const steps = ["A client pays for an order", "You deliver and they approve", "After a short check, you can withdraw it"];
  return (
    <div className="rounded-xl border border-dashed border-line px-4 py-8 sm:py-12">
      <p className="text-center font-semibold">Your chart starts with your first completed order</p>
      <ol className="mx-auto mt-6 grid max-w-xl gap-4 sm:grid-cols-3">{steps.map((s, i) => (
        <li key={s} className="flex items-center gap-3 text-sm text-muted sm:flex-col sm:text-center"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent/10 text-sm font-semibold text-accent">{i + 1}</span>{s}</li>
      ))}</ol>
    </div>
  );
}

function PayoutForm({ available, hold, account, country }: { available: number; hold: number; account?: PayoutAccount; country: string }) {
  const toast = useResult();
  const [edit, setEdit] = useState(false);
  const [amt, setAmt] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    let minor = 0;
    try { minor = Number(toMinorUnits(amt, CUR)); } catch { toast({ ok: false, error: "Enter a valid amount." }); return; }
    if (await toast(requestPayout(minor, CUR), "Payout requested.")) setAmt("");
  };
  if (!account || edit) return <PayoutDetailsForm account={account} country={country} onDone={() => setEdit(false)} />;
  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="font-semibold">Withdraw money</h2>
      <Field id="amt" label={`Amount (${CUR})`}>
        <div className="relative">
          <input id="amt" inputMode="decimal" autoComplete="off" placeholder="0.00" value={amt} onChange={(e) => setAmt(e.target.value)} className="input pr-16" required disabled={available <= 0} />
          <button type="button" disabled={available <= 0} onClick={() => setAmt((available / 100).toFixed(2))} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-3 py-1.5 text-xs font-semibold text-accent hover:bg-fg/5 disabled:opacity-40">All</button>
        </div>
      </Field>
      <PayoutTarget account={account} onEdit={() => setEdit(true)} />
      <button className="btn-primary w-full" type="submit" disabled={available <= 0}>Request payout</button>
      <p className="text-xs text-muted">{available > 0 ? "The Mylance team checks each request. The transfer and currency exchange fee is taken from the payout, and you see it here once the money is sent." : `You can withdraw your earnings ${hold} days after the client approves the work.`}</p>
    </form>
  );
}

const STAGES = ["Paid", "In progress", "Delivered", "Approved"];
const stageOf = (s: string) => (s === "payment_confirmed" ? 0 : s === "delivered" ? 2 : 1);
type Coming = ReturnType<typeof earningsOf>["incoming"];

function Incoming({ incoming, unpaid }: { incoming: Coming; unpaid: Coming }) {
  const [all, setAll] = useState(false);
  const list = [...incoming, ...unpaid];
  return (
    <Panel title="Money on its way" note="It is yours once the client approves the work.">
      {list.length === 0 ? <p className="py-6 text-center text-sm text-muted">No active orders right now. <Link href="/projects" className="text-accent hover:underline">Find a project</Link></p> : (
        <ul className="space-y-5">{(all ? list : list.slice(0, 4)).map(({ order: o, who, net }) => {
          const waiting = o.status === "pending_payment";
          const stage = stageOf(o.status);
          return (
            <li key={o.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/dashboard/orders/${o.id}`} className="block truncate text-sm font-medium hover:underline">{o.title}</Link>
                  <p className="truncate text-xs text-muted">{who}{o.deadline ? ` · due ${day(o.deadline)}` : ""}</p>
                </div>
                <p className={`shrink-0 text-sm font-semibold tabular-nums ${waiting ? "text-muted" : ""}`}>{eur(net)}</p>
              </div>
              {waiting ? <p className="mt-1.5 text-xs text-warning">The client has not paid yet. Not counted in your totals.</p>
                : o.status === "disputed" ? <p className="mt-1.5 text-xs text-danger">On hold: a dispute is open on this order.</p> : (
                  <>
                    <div aria-hidden className="mt-2.5 grid grid-cols-4 gap-1">{STAGES.map((s, i) => <span key={s} className={`h-1.5 rounded-full ${i <= stage ? "bg-accent" : "bg-fg/10"}`} />)}</div>
                    <p className="mt-1.5 text-xs text-muted">{o.status === "revision_requested" ? "Changes requested by the client" : STAGES[stage]}<span aria-hidden> · </span>next: {STAGES[stage + 1].toLowerCase()}</p>
                  </>
                )}
            </li>
          );
        })}</ul>
      )}
      {!all && <More hidden={list.length - 4} onClick={() => setAll(true)} />}
    </Panel>
  );
}

/** Of what clients paid for the work: the freelancer's part, the Mylance fee and the cost of sending money. */
function Split({ earned, payouts }: { earned: EarningTx[]; payouts: PayoutTx[] }) {
  const gross = total(earned, (t) => t.gross);
  const fee = total(earned, (t) => t.fee);
  const sent = payouts.filter((p) => p.status === "paid");
  const sentTotal = total(sent, (p) => p.amount), transfer = total(sent, (p) => p.fee);
  const parts: [string, number, string][] = [["You keep", gross - fee, "bg-accent"], ["Mylance fee", fee, "bg-fg/35"]];
  return (
    <Panel title="What the fees cost you" note="In the period chosen above.">
      <h3 className="text-sm font-medium">On your work{gross > 0 && <span className="font-normal text-muted"> · {eur(gross)} agreed with clients</span>}</h3>
      {gross > 0 && <div aria-hidden className="mt-3 flex h-2 gap-0.5">{parts.map(([k, v, c]) => v > 0 && <span key={k} className={`min-w-1 rounded-full ${c}`} style={{ flexGrow: v, flexBasis: 0 }} />)}</div>}
      <dl className="mt-3 space-y-2 text-sm">{parts.map(([k, v, c]) => <Part key={k} k={k} v={eur(v)} pct={gross > 0 ? percent(v, gross) : ""} dot={c} />)}</dl>
      <h3 className="mt-6 border-t border-line pt-5 text-sm font-medium">On your payouts{sentTotal > 0 && <span className="font-normal text-muted"> · {eur(sentTotal)} sent</span>}</h3>
      {sent.length === 0 ? <p className="mt-2 text-sm text-muted">No payout sent in this period. The transfer and exchange fee will show here.</p>
        : <dl className="mt-3 space-y-2 text-sm"><Part k="Transfer and exchange fee" v={eur(transfer)} pct={percent(transfer, sentTotal)} /></dl>}
    </Panel>
  );
}
function Part({ k, v, pct, dot }: { k: string; v: string; pct: string; dot?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-muted">{dot && <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${dot}`} />}{k}</dt>
      <dd className="whitespace-nowrap tabular-nums"><span className="mr-3 text-muted">{pct}</span><strong className="font-semibold">{v}</strong></dd>
    </div>
  );
}

function EarningRow({ t }: { t: EarningTx }) {
  return (
    <MoneyRow icon={<ArrowDownLeft size={18} />} title={t.title} sub={`${day(t.at)} · from ${t.who}`} amount={`+${eur(t.net)}`} amountNote="Earned" tone="text-success">
      <dl className="space-y-2">
        <Line k="Price agreed with the client" v={eur(t.gross)} />
        <Line k="Mylance fee" hint={percent(t.fee, t.gross)} v={`−${eur(t.fee)}`} />
        <Line k="Your earnings" v={eur(t.net)} strong />
      </dl>
      {!t.clears ? <p className="mt-3 text-xs text-danger">On hold: the client&apos;s bank is questioning the payment.</p> : t.clears > new Date().toISOString() && <p className="mt-3 text-xs text-muted">You can withdraw this from {day(t.clears)}.</p>}
      <Link href={`/dashboard/orders/${t.id}`} className="mt-3 inline-block text-xs text-accent hover:underline">Open the order</Link>
    </MoneyRow>
  );
}

function PayoutRow({ t }: { t: PayoutTx }) {
  const sent = t.status === "paid";
  return (
    <MoneyRow icon={sent ? <Check size={18} /> : <ArrowUpRight size={18} />} title={sent ? "Payout sent" : t.status === "pending" ? "Payout requested" : "Payout declined"}
      sub={`${day(t.paidAt ?? t.at)}${t.provider ? ` · ${t.provider}` : ""}`} amount={t.status === "rejected" ? eur(t.amount) : `−${eur(t.amount)}`} tone={t.status === "rejected" ? "text-muted line-through" : "text-fg"}
      amountNote={t.received ? `${nice(t.received.minor, t.received.currency)} received` : undefined}>
      {sent && t.received ? (
        <dl className="space-y-2">
          <Line k="Taken from your balance" v={eur(t.amount)} />
          <Line k="Transfer and exchange fee" hint={percent(t.fee, t.amount)} v={`−${eur(t.fee)}`} />
          {t.rate && <Line k="Exchange rate" v={`€1 = ${t.rate.toLocaleString("en", { maximumFractionDigits: t.rate < 10 ? 4 : 2 })} ${t.received.currency}`} />}
          <Line k="You received" v={nice(t.received.minor, t.received.currency)} strong />
        </dl>
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-muted"><StatusBadge status={t.status} />{t.status === "pending" ? "Mylance is checking this request. The fee and the amount you receive show here once it is sent." : t.status === "rejected" ? "This request was declined, so the money stayed in your balance." : "This payout was sent."}</div>
      )}
    </MoneyRow>
  );
}
