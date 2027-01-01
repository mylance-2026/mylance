"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { moderateService, refundOrder, releaseEarnings, resolveDispute, resolveReport, reviewPayout, setAutoCompleteDays, setSuspended, updateSettings } from "@/lib/data";
import { useSession, type Db } from "@/lib/demo/store";
import { label, money } from "@/lib/format";
import { BASE_CURRENCY, toMinorUnits } from "@/lib/domain/money";
import { LIVE } from "@/lib/backend";
import type { PayoutRec } from "@/lib/demo/store";
import { payoutLine } from "@/lib/domain/payout-account";
import { FINANCE, METRICS } from "@/lib/admin";
import { AdminVisitors } from "./admin-visitors";
import { AdminSafety } from "./admin-safety";
import { Field } from "./ui";
import { StatusBadge } from "./cards";
import { useResult } from "./toast";

function Table({ title, columns, rows, empty }: { title: string; columns: string[]; rows: ReactNode[][]; empty: string }) {
  const [q, setQ] = useState("");
  const shown = q ? rows.filter((r) => r.map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : "")).join(" ").toLowerCase().includes(q.toLowerCase())) : rows;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{title}</h1>
        <div><label htmlFor="s" className="sr-only">Search {title}</label><input id="s" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${title.toLowerCase()}`} className="input" /></div>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{title}</caption>
          <thead><tr className="border-b border-line text-muted">{columns.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-5 py-3 font-medium">{c}</th>)}</tr></thead>
          <tbody>
            {shown.length === 0 ? <tr><td colSpan={columns.length} className="px-5 py-10 text-center text-muted">{empty}</td></tr>
              : shown.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, j) => <td key={j} className="px-5 py-3 align-middle">{c}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </>
  );
}

const d = (s: string) => new Date(s).toLocaleDateString();
const name = (db: Db, id: string) => db.users.find((u) => u.id === id)?.name ?? "—";

export function AdminView({ slug }: { slug: string }) {
  const { db, user } = useSession();
  const toast = useResult();
  const [cf, setCf] = useState<string | null>(null);
  const [ff, setFf] = useState<string | null>(null);
  const [cd, setCd] = useState<string | null>(null);
  const [mf, setMf] = useState<string | null>(null);
  const [sb, setSb] = useState<string | null>(null);
  const [se, setSe] = useState<string | null>(null);
  const [fm, setFm] = useState<string | null>(null);
  const [mod, setMod] = useState<boolean | null>(null);
  const [days, setDays] = useState<string | null>(null);
  if (!db.ready) return null;
  const btn = (text: string, fn: () => void, danger?: boolean) => <button className={`btn-secondary px-3 py-1.5 ${danger ? "text-danger" : ""}`} onClick={fn}>{text}</button>;

  if (slug === "") {
    const completed = db.orders.filter((o) => o.status === "completed");
    const paid = db.payments.filter((p) => p.status === "succeeded");
    const vol = paid.reduce((a, p) => a + p.amountMinor, 0);
    const fees = completed.reduce((a, o) => a + o.clientFeeMinor + o.freelancerFeeMinor, 0);
    const refunds = db.payments.filter((p) => p.status === "refunded").reduce((a, p) => a + p.amountMinor, 0);
    const values: Record<string, string> = {
      "Registered users": String(db.users.length),
      "Active freelancers": String(db.users.filter((u) => u.isFreelancer && !u.suspended).length),
      "Published services": String(db.services.filter((s) => s.status === "published" && s.moderation === "approved").length),
      "Published projects": String(db.projects.filter((p) => p.status === "published").length),
      "Completed orders": String(completed.length),
      "Open disputes": String(db.disputes.filter((x) => x.status === "open").length),
      "Pending payout requests": String(db.payouts.filter((p) => p.status === "pending").length),
      "Gross transaction volume": money(vol, BASE_CURRENCY),
      "Platform fee revenue": money(fees, BASE_CURRENCY),
      Refunds: money(refunds, BASE_CURRENCY),
    };
    const byStatus = db.orders.reduce<Record<string, number>>((a, o) => ({ ...a, [o.status]: (a[o.status] ?? 0) + 1 }), {});
    return (
      <>
        <h1 className="mb-6 page-title">Overview</h1>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{METRICS.map((m) => <li key={m} className="card p-5"><p className="text-sm text-muted">{m}</p><p className="mt-2 text-2xl font-bold">{values[m]}</p></li>)}</ul>
        <h2 className="mb-3 mt-8 text-lg font-semibold">Finance ({BASE_CURRENCY})</h2>
        <p className="mb-3 text-sm text-muted">Transaction volume is the total paid by clients. Platform revenue is only the fees on completed orders. They are reported separately.</p>
        <ul className="grid gap-4 sm:grid-cols-3">{FINANCE.map((m) => <li key={m} className="card p-5"><p className="text-sm text-muted">{m}</p><p className="mt-2 text-2xl font-bold">{values[m]}</p></li>)}</ul>
        <h2 className="mb-3 mt-8 text-lg font-semibold">Orders by status</h2>
        {Object.keys(byStatus).length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : <ul className="flex flex-wrap gap-3">{Object.entries(byStatus).map(([k, v]) => <li key={k} className="glossy-pill px-4 py-1.5 text-sm">{label(k)}: {v}</li>)}</ul>}
      </>
    );
  }

  switch (slug) {
    case "visitors":
      return <AdminVisitors />;
    case "safety":
      return <AdminSafety />;
    case "users":
      return <Table title="Users" empty="No users yet." columns={["Name", "Username", "Roles", "Status", "Joined", ""]} rows={db.users.map((u) => [
        u.name, `@${u.username}`, [u.isClient && "client", u.isFreelancer && "freelancer", u.isAdmin && "admin"].filter(Boolean).join(", "),
        <StatusBadge key="s" status={u.suspended ? "rejected" : "published"} />, d(u.createdAt),
        u.id === user?.id ? "" : u.suspended ? btn("Restore", () => toast(setSuspended(u.id, false), "Account restored.")) : btn("Suspend", () => confirm(`Suspend ${u.name}?`) && toast(setSuspended(u.id, true), "Account suspended."), true),
      ])} />;
    case "services":
      return <Table title="Services" empty="No services to moderate." columns={["Title", "Seller", "Status", "Moderation", "Created", ""]} rows={db.services.map((s) => [
        <Link key="l" className="text-accent hover:underline" href={`/services/${s.slug}`}>{s.title}</Link>, name(db, s.sellerId), <StatusBadge key="a" status={s.status} />, <StatusBadge key="b" status={s.moderation} />, d(s.createdAt),
        <span key="x" className="flex gap-2">{s.moderation !== "approved" && btn("Approve", () => toast(moderateService(s.id, true), "Service approved."))}{s.moderation !== "rejected" && btn("Reject", () => toast(moderateService(s.id, false), "Service rejected."), true)}</span>,
      ])} />;
    case "projects":
      return <Table title="Projects" empty="No projects yet." columns={["Title", "Owner", "Status", "Budget", "Created"]} rows={db.projects.map((p) => [<Link key="l" className="text-accent hover:underline" href={`/projects/${p.id}`}>{p.title}</Link>, name(db, p.ownerId), <StatusBadge key="s" status={p.status} />, `${money(p.minMinor, p.currency)} – ${money(p.maxMinor, p.currency)}`, d(p.createdAt)])} />;
    case "orders":
      return <Table title="Orders" empty="No orders yet." columns={["Order", "Client", "Freelancer", "Status", "Amount", ""]} rows={db.orders.map((o) => [<Link key="l" className="text-accent hover:underline" href={`/dashboard/orders/${o.id}`}>{o.title}</Link>, name(db, o.clientId), name(db, o.freelancerId), <StatusBadge key="s" status={o.status} />, money(o.baseMinor, o.currency),
        <span key="x" className="flex gap-2">
          {["payment_confirmed", "in_progress", "delivered", "revision_requested", "disputed"].includes(o.status) && btn("Refund", () => { const r = prompt("Refund the client in full and end this order? Both sides see your reason."); if (r !== null) void toast(refundOrder(o.id, r), "Order refunded. The money goes back to the client."); }, true)}
          {o.contested && btn("Release earnings", () => confirm("The bank questioned this payment. Let the freelancer withdraw the earnings?") && toast(releaseEarnings(o.id), "Earnings released."))}
        </span>])} />;
    case "payments":
      return <Table title="Payments" empty="No payments recorded." columns={["Reference", "Order", "Status", "Amount", "Date"]} rows={db.payments.map((p) => [p.ref, db.orders.find((o) => o.id === p.orderId)?.title ?? "—", <StatusBadge key="s" status={p.status} />, money(p.amountMinor, p.currency), d(p.at)])} />;
    case "payouts":
      return <Table title="Payouts" empty="No payout requests." columns={["Freelancer", "Amount", "Pay to", "Status", "Requested", "Sent", ""]} rows={db.payouts.map((p) => [name(db, p.userId), money(p.amountMinor, p.currency), p.destination ? <span key="t" className="select-all">{payoutLine(p.destination)}</span> : "—", <StatusBadge key="s" status={p.status} />, d(p.at), sentSummary(p),
        p.status === "pending" ? <span key="x" className="flex gap-2">{btn("Mark as sent", () => markSent(p, toast))}{btn("Reject", () => confirm("Reject this payout request?") && toast(reviewPayout(p.id, false), "Payout rejected."), true)}</span> : ""])} />;
    case "disputes":
      return <Table title="Disputes" empty="No disputes." columns={["Order", "Opened by", "Reason", "Status", "Resolve"]} rows={db.disputes.map((x) => [
        <Link key="l" className="text-accent hover:underline" href={`/dashboard/orders/${x.orderId}`}>{db.orders.find((o) => o.id === x.orderId)?.title ?? "Order"}</Link>, name(db, x.openedBy), <span key="r" className="line-clamp-2 max-w-xs">{x.reason}</span>, <StatusBadge key="s" status={x.status} />,
        x.status === "open" ? <span key="x" className="flex flex-wrap gap-2">{btn("Pay the freelancer", () => confirm("Complete the order? The freelancer keeps the earnings.") && toast(resolveDispute(x.id, "completed"), "Order completed."))}{btn("Refund the client", () => confirm("Refund the client in full?") && toast(resolveDispute(x.id, "refunded"), "Order refunded. The money goes back to the client."))}</span> : label(x.resolution),
      ])} />;
    case "reports":
      return <Table title="Reports" empty="No reports." columns={["About", "Reporter", "Reason", "Status", ""]} rows={db.reports.map((r) => [r.userId ? <Link key="p" className="text-accent hover:underline" href="/admin/safety">{name(db, r.userId)}</Link> : db.services.find((s) => s.id === r.serviceId)?.title ?? "—", name(db, r.reporterId), r.reason, <StatusBadge key="s" status={r.status} />, r.status === "open" ? btn("Resolve", () => toast(resolveReport(r.id), "Report resolved.")) : ""])} />;
    case "audit-logs":
      return <Table title="Audit logs" empty="No audit entries." columns={["Time", "Actor", "Action", "Entity"]} rows={db.audit.map((a) => [new Date(a.at).toLocaleString(), name(db, a.actor), a.action, a.entity])} />;
    case "settings":
      return (
        <form className="space-y-6" onSubmit={(e) => {
          e.preventDefault();
          const c = Math.round(Number(cf ?? db.settings.clientFeeBps / 100) * 100), f = Math.round(Number(ff ?? db.settings.freelancerFeeBps / 100) * 100);
          const disc = Math.round(Number(cd ?? (db.settings.clientDiscountBps ?? 0) / 100) * 100);
          const min = Math.round(Number(mf ?? (db.settings.clientMinFeeMinor ?? 0) / 100) * 100);
          const small = { belowMinor: Math.round(Number(sb ?? (db.settings.clientSmallBelowMinor ?? 0) / 100) * 100), extraMinor: Math.round(Number(se ?? (db.settings.clientSmallExtraMinor ?? 0) / 100) * 100), discountFromMinor: Math.round(Number(fm ?? (db.settings.clientDiscountFromMinor ?? 0) / 100) * 100) };
          const dd = Number(days ?? db.settings.autoCompleteDays ?? 7);
          void (async () => {
            if (!(await toast(updateSettings(c, f, mod ?? db.settings.requireModeration, disc, min, small)))) return;
            if (dd !== (db.settings.autoCompleteDays ?? 7)) { if (!(await toast(setAutoCompleteDays(dd)))) return; }
            toast({ ok: true, data: undefined }, "Settings saved and logged.");
          })();
        }}>
          <h1 className="page-title">Settings</h1>
          <section className="card space-y-4 p-6">
            <h2 className="font-semibold">Platform fees</h2>
            <p className="text-sm text-muted">Rates are in percent. Existing orders keep the rates frozen when they were created.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cf" label="Client fee (%)"><input id="cf" type="number" step="0.01" min={0} max={100} value={cf ?? db.settings.clientFeeBps / 100} onChange={(e) => setCf(e.target.value)} className="input" /></Field>
              <Field id="cd" label="Discount for European card or transfer (%)"><input id="cd" type="number" step="0.01" min={0} max={100} value={cd ?? (db.settings.clientDiscountBps ?? 0) / 100} onChange={(e) => setCd(e.target.value)} className="input" /></Field>
              <Field id="mf" label={`Minimum client fee (${BASE_CURRENCY}, 0 = off)`}><input id="mf" type="number" step="0.01" min={0} max={1000} value={mf ?? (db.settings.clientMinFeeMinor ?? 0) / 100} onChange={(e) => setMf(e.target.value)} className="input" /></Field>
              <Field id="fm" label={`Discount starts at a price of (${BASE_CURRENCY})`}><input id="fm" type="number" step="0.01" min={0} max={1000} value={fm ?? (db.settings.clientDiscountFromMinor ?? 0) / 100} onChange={(e) => setFm(e.target.value)} className="input" /></Field>
              <Field id="sb" label={`Small order: price under (${BASE_CURRENCY})`}><input id="sb" type="number" step="0.01" min={0} max={1000} value={sb ?? (db.settings.clientSmallBelowMinor ?? 0) / 100} onChange={(e) => setSb(e.target.value)} className="input" /></Field>
              <Field id="se" label={`Small order: added to the minimum (${BASE_CURRENCY})`}><input id="se" type="number" step="0.01" min={0} max={1000} value={se ?? (db.settings.clientSmallExtraMinor ?? 0) / 100} onChange={(e) => setSe(e.target.value)} className="input" /></Field>
              <Field id="ff" label="Freelancer fee (%)"><input id="ff" type="number" step="0.01" min={0} max={100} value={ff ?? db.settings.freelancerFeeBps / 100} onChange={(e) => setFf(e.target.value)} className="input" /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mod ?? db.settings.requireModeration} onChange={(e) => setMod(e.target.checked)} /> Require admin approval before services go public</label>
          </section>
          <section className="card space-y-4 p-6">
            <h2 className="font-semibold">Automatic approval</h2>
            <p className="text-sm text-muted">A delivered order is approved automatically when the client neither approves it nor asks for a revision within this many days. The Terms say 7 days: change them too if you change this.</p>
            <Field id="acd" label="Days after delivery"><input id="acd" type="number" min={1} max={30} step={1} value={days ?? db.settings.autoCompleteDays ?? 7} onChange={(e) => setDays(e.target.value)} className="input max-w-32" /></Field>
          </section>
          <button type="submit" className="btn-primary">Save settings</button>
          {db.contacts.length > 0 && (
            <section className="card p-6"><h2 className="mb-3 font-semibold">Contact messages</h2>
              <ul className="space-y-3 text-sm">{db.contacts.map((c) => <li key={c.id}><p className="font-medium">{c.name} · {c.email}</p><p className="text-muted">{c.message}</p></li>)}</ul></section>
          )}
        </form>
      );
    default:
      return null;
  }
}


/** What the freelancer actually received, once an admin has recorded the transfer. */
function sentSummary(p: PayoutRec): string {
  if (p.status !== "paid" || !p.payoutCurrency || p.payoutAmountMinor == null) return "";
  return `${money(p.payoutAmountMinor, p.payoutCurrency)} via ${p.provider || "—"} (fees ${money(p.feeMinor ?? 0, p.currency)})`;
}

/**
 * Records a payout that an admin sent by hand (Wise, Payoneer…): the transfer fee taken from the
 * freelancer's amount, and what arrived in their currency. Preview mode only flips the status.
 */
function markSent(p: PayoutRec, toast: ReturnType<typeof useResult>) {
  if (!LIVE) return void toast(reviewPayout(p.id, true), "Payout approved (no money moves in preview).");
  try {
    const fee = prompt(`${p.destination ? `Pay to: ${payoutLine(p.destination)}\n\n` : ""}Transfer fees in ${p.currency}, paid by the freelancer (e.g. 4.50). Requested: ${money(p.amountMinor, p.currency)}`, "0");
    if (fee === null) return;
    const cur = prompt("Currency the freelancer received (3 letters)", "INR");
    if (cur === null) return;
    const amount = prompt(`Amount received in ${cur.toUpperCase()} (e.g. 9150.00)`);
    if (amount === null) return;
    const provider = prompt("Payout service used", "Wise") ?? "";
    const ref = prompt("Transfer reference (optional)", "") ?? "";
    const currency = cur.trim().toUpperCase();
    const feeMinor = Number(toMinorUnits(fee.trim() || "0", p.currency));
    const payoutAmountMinor = Number(toMinorUnits(amount.trim(), currency));
    const net = p.amountMinor - feeMinor;
    const fxRate = net > 0 ? Number((payoutAmountMinor / net).toFixed(8)) : undefined;
    void toast(reviewPayout(p.id, true, { feeMinor, payoutCurrency: currency, payoutAmountMinor, fxRate, provider: provider.trim(), ref: ref.trim() }), "Payout recorded as sent.");
  } catch (e) {
    toast({ ok: false, error: e instanceof Error ? `Check the amounts: ${e.message}` : "Check the amounts." });
  }
}
