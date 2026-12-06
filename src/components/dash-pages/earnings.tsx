"use client";

import { useState, type FormEvent } from "react";
import { Wallet } from "lucide-react";
import { balanceOf, requestPayout } from "@/lib/data";
import { useSession } from "@/lib/demo/store";
import { BASE_CURRENCY, toMinorUnits } from "@/lib/domain/money";
import { money } from "@/lib/format";
import { EmptyState, Field } from "@/components/ui";
import { Loading } from "@/components/guards";
import { StatusBadge } from "@/components/cards";
import { useResult } from "@/components/toast";
import { useLocalEstimate } from "@/lib/fx";

const CUR = BASE_CURRENCY;

export default function Earnings() {
  const { db, user } = useSession();
  const toast = useResult();
  const [amt, setAmt] = useState("");
  const b = user && db.ready ? balanceOf(db, user.id, CUR) : null;
  const estimate = useLocalEstimate(b?.available ?? 0, user?.country);
  if (!db.ready || !user || !b) return <Loading />;
  const payouts = db.payouts.filter((p) => p.userId === user.id).sort((a, c) => c.at.localeCompare(a.at));
  const cards: [string, number][] = [["Available balance", b.available], ["Pending clearance", b.pending], ["Requested", b.requested], ["Paid out", b.paidOut]];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    let minor = 0;
    try { minor = Number(toMinorUnits(amt, CUR)); } catch { toast({ ok: false, error: "Enter a valid amount." }); return; }
    if (await toast(requestPayout(minor, CUR), "Payout requested.")) setAmt("");
  };

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Earnings</h1>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([k, v], i) => (
        <li key={k} className="card p-5">
          <p className="text-sm text-muted">{k}</p>
          <p className="mt-2 text-2xl font-bold">{money(v, CUR)}</p>
          {i === 0 && estimate && <p className="mt-1 text-sm text-accent">{estimate} today</p>}
        </li>
      ))}</ul>
      <p className="mt-3 text-xs text-muted">Balances are kept in {CUR}. The amount in your currency is an estimate at today&apos;s rate; the exact amount is fixed when your payout is sent. Transfer fees (including currency conversion) are deducted from each payout. Payouts are reviewed by the Mylance team.</p>
      <form onSubmit={submit} className="card mt-6 flex flex-wrap items-end gap-3 p-5">
        <Field id="amt" label={`Request payout (${CUR})`}><input id="amt" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} className="input" required /></Field>
        <button className="btn-primary" type="submit">Request payout</button>
      </form>
      <h2 className="mb-3 mt-8 text-lg font-semibold">Payout requests</h2>
      {payouts.length === 0 ? <EmptyState icon={Wallet} title="No payouts yet" body="Payout requests and their status will be listed here." /> : (
        <ul className="space-y-3">{payouts.map((p) => (
          <li key={p.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <span>
              {money(p.amountMinor, p.currency)} · requested {new Date(p.at).toLocaleDateString()}
              {p.status === "paid" && p.payoutCurrency && p.payoutAmountMinor != null && (
                <span className="mt-1 block text-muted">Transfer fees −{money(p.feeMinor ?? 0, p.currency)} · you received <strong className="text-fg">{money(p.payoutAmountMinor, p.payoutCurrency)}</strong>{p.paidAt ? ` on ${new Date(p.paidAt).toLocaleDateString()}` : ""}</span>
              )}
            </span>
            <StatusBadge status={p.status} />
          </li>
        ))}</ul>
      )}
    </>
  );
}
