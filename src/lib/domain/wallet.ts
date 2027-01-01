import type { Db, OrderRec, PayoutRec } from "../demo/store";
import { clearsAt } from "./deadlines";
import { BASE_CURRENCY, minorUnitExponent } from "./money";

/**
 * Turns orders, payments and payouts into what the Wallet page shows. Display only: the balance
 * that can be withdrawn is always checked again by the database when a payout is requested.
 */

/** Paid for by the client, not finished yet: this money is on its way to the freelancer. */
export const ACTIVE_PAID = ["payment_confirmed", "in_progress", "delivered", "revision_requested", "disputed"];

export interface EarningTx { kind: "earning"; id: string; at: string; title: string; who: string; gross: number; fee: number; net: number;
  /** Held until then. Null while the client's bank questions the payment. */
  clears: string | null }
export interface PayoutTx {
  kind: "payout"; id: string; at: string; status: PayoutRec["status"]; amount: number; fee: number;
  /** What arrived, in the freelancer's own currency. Only known once the payout is sent. */
  received?: { minor: number; currency: string }; rate?: number; provider: string; paidAt?: string;
}
export type WalletTx = EarningTx | PayoutTx;
export interface PaymentTx {
  kind: "payment"; id: string; orderId: string; at: string; title: string; who: string;
  price: number; fee: number; total: number; refunded: boolean; orderStatus: string;
}
/** One change of a running total: money in or money out, at a moment. */
export interface Move { at: string; in: number; out: number }

const newestFirst = (a: { at: string }, b: { at: string }) => b.at.localeCompare(a.at);
const nameOf = (db: Db, id: string) => db.users.find((u) => u.id === id)?.name ?? "Mylance member";

/** When an order was completed: its closing date, or the matching entry in its history on older data. */
export function completedAt(o: OrderRec): string {
  return o.closedAt ?? [...o.events].reverse().find((e) => /completed/i.test(e.text))?.at ?? o.events.at(-1)?.at ?? o.createdAt;
}

export function earningsOf(db: Db, userId: string, currency = BASE_CURRENCY, at = new Date()) {
  const orders = db.orders.filter((o) => o.freelancerId === userId && o.currency === currency);
  const earnings = orders.filter((o) => o.status === "completed").map((o): EarningTx => ({
    kind: "earning", id: o.id, at: completedAt(o), title: o.title, who: nameOf(db, o.clientId),
    gross: o.baseMinor, fee: o.freelancerFeeMinor, net: o.baseMinor - o.freelancerFeeMinor,
    clears: o.contested ? null : clearsAt(completedAt(o), db.settings).toISOString(),
  }));
  const now = at.toISOString();
  const payouts = db.payouts.filter((p) => p.userId === userId && p.currency === currency).map((p): PayoutTx => {
    const sent = p.status === "paid" && p.payoutCurrency && p.payoutAmountMinor != null;
    const received = sent ? { minor: p.payoutAmountMinor!, currency: p.payoutCurrency! } : undefined;
    const fee = p.status === "paid" ? p.feeMinor ?? 0 : 0;
    const converted = p.amountMinor - fee;
    return {
      kind: "payout", id: p.id, at: p.at, status: p.status, amount: p.amountMinor, fee, received, provider: p.provider ?? "", paidAt: p.paidAt,
      rate: received && received.currency !== currency && converted > 0
        ? received.minor / 10 ** minorUnitExponent(received.currency) / (converted / 10 ** minorUnitExponent(currency)) : undefined,
    };
  });
  const byDeadline = (a: OrderRec, b: OrderRec) => (a.deadline || "9999").localeCompare(b.deadline || "9999");
  return {
    txs: [...earnings, ...payouts].sort(newestFirst) as WalletTx[],
    incoming: orders.filter((o) => ACTIVE_PAID.includes(o.status)).sort(byDeadline).map((o) => ({ order: o, who: nameOf(db, o.clientId), net: o.baseMinor - o.freelancerFeeMinor })),
    unpaid: orders.filter((o) => o.status === "pending_payment").sort(byDeadline).map((o) => ({ order: o, who: nameOf(db, o.clientId), net: o.baseMinor - o.freelancerFeeMinor })),
    // A requested payout leaves the balance at once; a declined one never left it.
    // Earnings join the balance once they are no longer held.
    moves: [
      ...earnings.filter((e) => e.clears && e.clears <= now).map((e): Move => ({ at: e.clears!, in: e.net, out: 0 })),
      ...payouts.filter((p) => p.status !== "rejected").map((p): Move => ({ at: p.at, in: 0, out: p.amount })),
    ],
    earned: earnings.map((e): Move => ({ at: e.at, in: e.net, out: 0 })),
  };
}

export function spendingOf(db: Db, userId: string, currency = BASE_CURRENCY) {
  const orders = new Map(db.orders.filter((o) => o.clientId === userId && o.currency === currency).map((o) => [o.id, o]));
  const payments = db.payments.flatMap((p): PaymentTx[] => {
    const o = orders.get(p.orderId);
    return o ? [{
      kind: "payment", id: p.id, orderId: o.id, at: p.at, title: o.title, who: nameOf(db, o.freelancerId),
      price: o.baseMinor, fee: p.amountMinor - o.baseMinor, total: p.amountMinor, refunded: p.status === "refunded", orderStatus: o.status,
    }] : [];
  }).sort(newestFirst);
  const kept = payments.filter((p) => !p.refunded);
  const toPay = [...orders.values()].filter((o) => o.status === "pending_payment");
  const sum = (list: PaymentTx[]) => list.reduce((s, p) => s + p.total, 0);
  return {
    payments,
    spent: sum(kept),
    inProgress: sum(kept.filter((p) => ACTIVE_PAID.includes(p.orderStatus))),
    refunded: sum(payments.filter((p) => p.refunded)),
    toPay: toPay.map((o) => ({ order: o, who: nameOf(db, o.freelancerId), total: o.baseMinor + o.clientFeeMinor })),
    moves: kept.map((p): Move => ({ at: p.at, in: p.total, out: 0 })),
  };
}

// ---------- time ranges ----------
export const RANGES = [["7d", "7 days"], ["30d", "30 days"], ["3m", "3 months"], ["1y", "1 year"], ["all", "All"]] as const;
export type RangeId = (typeof RANGES)[number][0];
export type Unit = "day" | "week" | "month" | "year";
export interface Range { from: Date; prevFrom: Date | null; line: Unit; bars: Unit }

const DAY = 86_400_000;
const midnight = (d: Date, plusDays = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plusDays);

export function rangeOf(id: RangeId, now: Date, firstMove?: string): Range {
  if (id === "7d") return { from: midnight(now, -6), prevFrom: midnight(now, -13), line: "day", bars: "day" };
  if (id === "30d") return { from: midnight(now, -29), prevFrom: midnight(now, -59), line: "day", bars: "day" };
  if (id === "3m") return { from: midnight(now, -90), prevFrom: midnight(now, -181), line: "day", bars: "week" };
  if (id === "1y") return { from: new Date(now.getFullYear(), now.getMonth() - 11, 1), prevFrom: new Date(now.getFullYear(), now.getMonth() - 23, 1), line: "week", bars: "month" };
  const first = firstMove ? new Date(firstMove) : now;
  const days = (now.getTime() - first.getTime()) / DAY;
  // Starts a little before the first movement, so the line visibly rises from zero.
  if (days < 30) return { from: midnight(now, -29), prevFrom: null, line: "day", bars: "day" };
  if (days < 120) return { from: midnight(first, -2), prevFrom: null, line: "day", bars: "week" };
  if (days < 1100) return { from: new Date(first.getFullYear(), first.getMonth(), 1), prevFrom: null, line: "week", bars: "month" };
  return { from: new Date(first.getFullYear(), 0, 1), prevFrom: null, line: "month", bars: "year" };
}

export interface Bucket { start: Date; end: Date; in: number; out: number; /** Running total at the end of this step. */ balance: number }

const step = (d: Date, u: Unit) =>
  u === "day" ? midnight(d, 1) : u === "week" ? midnight(d, 7)
    : u === "month" ? new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()) : new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());

/** Splits the time from `from` to `now` into equal steps, with the money in, money out and running total of each. */
export function buckets(moves: Move[], from: Date, now: Date, unit: Unit): Bucket[] {
  const sorted = moves.map((m) => ({ ...m, t: new Date(m.at).getTime() })).sort((a, b) => a.t - b.t);
  let i = 0, balance = 0;
  while (i < sorted.length && sorted[i].t < from.getTime()) { balance += sorted[i].in - sorted[i].out; i++; }
  const out: Bucket[] = [];
  for (let start = from; start <= now; ) {
    const end = step(start, unit);
    const last = end > now;
    const b: Bucket = { start, end: last ? now : end, in: 0, out: 0, balance: 0 };
    // The last step takes everything left, so a clock a few seconds behind the server never hides money.
    for (; i < sorted.length && (last || sorted[i].t < end.getTime()); i++) { b.in += sorted[i].in; b.out += sorted[i].out; }
    balance += b.in - b.out;
    b.balance = balance;
    out.push(b);
    start = end;
  }
  return out;
}

export const inRange = (at: string, from: Date | null, to?: Date | null) => {
  const t = new Date(at).getTime();
  return (!from || t >= from.getTime()) && (!to || t < to.getTime());
};

/** Three or four round steps for the money axis, from 0 to just above the highest value (minor units). */
export function axisTicks(max: number): number[] {
  if (max <= 0) return [0];
  const rough = max / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const size = Math.max(100, [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough)!);
  return Array.from({ length: Math.ceil(max / size) + 1 }, (_, i) => i * size);
}

/** 500 of 10000 -> "5%". One decimal when it matters. */
export const percent = (part: number, whole: number) => (whole > 0 ? `${Number(((part / whole) * 100).toFixed(1))}%` : "0%");
