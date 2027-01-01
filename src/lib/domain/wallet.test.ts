import { describe, expect, it } from "vitest";
import type { Db } from "../demo/store";
import { axisTicks, buckets, completedAt, earningsOf, percent, rangeOf, spendingOf } from "./wallet";

const now = new Date(2026, 11, 24, 12);
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const order = (id: string, status: string, base: number, days: number, extra = {}) => ({
  id, clientId: "c", freelancerId: "f", title: id, status, currency: "EUR", baseMinor: base, clientFeeBps: 500, freelancerFeeBps: 500,
  clientFeeMinor: base * 0.05, freelancerFeeMinor: base * 0.05, requirements: "", deadline: "", revisionsAllowed: 1, revisionsUsed: 0,
  deliveries: [], events: [], createdAt: ago(days + 5), closedAt: ago(days), ...extra,
});
const db = {
  users: [{ id: "c", name: "Carl" }, { id: "f", name: "Fiona" }],
  orders: [
    order("a", "completed", 10000, 20), order("b", "completed", 20000, 3), order("live", "in_progress", 30000, 0, { closedAt: null }),
    order("new", "pending_payment", 5000, 0, { closedAt: null }), order("back", "refunded", 4000, 8), order("usd", "completed", 9900, 2, { currency: "USD" }),
  ],
  payments: ["a", "b", "live", "back"].map((id) => ({ id: "p" + id, orderId: id, ref: "", status: id === "back" ? "refunded" : "succeeded", amountMinor: { a: 10500, b: 21000, live: 31500, back: 4200 }[id], currency: "EUR", at: ago(10) })),
  payouts: [
    { id: "sent", userId: "f", amountMinor: 8000, currency: "EUR", status: "paid", at: ago(10), feeMinor: 200, payoutCurrency: "INR", payoutAmountMinor: 780000, paidAt: ago(9), provider: "Wise" },
    { id: "wait", userId: "f", amountMinor: 1000, currency: "EUR", status: "pending", at: ago(1) },
    { id: "no", userId: "f", amountMinor: 5000, currency: "EUR", status: "rejected", at: ago(2) },
  ],
  settings: { payoutHoldDays: 0 },
} as unknown as Db;

describe("earnings", () => {
  const w = earningsOf(db, "f", "EUR", now);
  it("ends the chart exactly on the balance that can be withdrawn, in every range and step", () => {
    const available = 9500 + 19000 - 8000 - 1000;
    for (const id of ["7d", "30d", "3m", "1y", "all"] as const) {
      const r = rangeOf(id, now, ago(20));
      for (const u of [r.line, r.bars]) expect(buckets(w.moves, r.from, now, u).at(-1)!.balance).toBe(available);
    }
  });
  it("leaves earnings that are still held, or questioned by the bank, out of the balance", () => {
    const held = { ...db, settings: { payoutHoldDays: 14 }, orders: [...db.orders, order("bank", "completed", 7000, 30, { contested: true })] } as unknown as Db;
    const h = earningsOf(held, "f", "EUR", now);
    expect(h.moves.filter((m) => m.in).map((m) => [m.at, m.in])).toEqual([[ago(6), 9500]]);
    expect(h.txs.find((t) => t.id === "bank")).toMatchObject({ clears: null });
    expect(h.earned).toHaveLength(3);
  });
  it("counts paid active orders as on their way and leaves unpaid ones out", () => {
    expect(w.incoming.map((i) => [i.order.id, i.net])).toEqual([["live", 28500]]);
    expect(w.unpaid.map((i) => i.order.id)).toEqual(["new"]);
  });
  it("shows the fee, the rate and what arrived on a sent payout", () => {
    const p = w.txs.find((t) => t.id === "sent");
    expect(p).toMatchObject({ amount: 8000, fee: 200, rate: 100, received: { minor: 780000, currency: "INR" } });
  });
  it("lists newest first and only euros", () => expect(w.txs.map((t) => t.id)).toEqual(["wait", "no", "b", "sent", "a"]));
  it("finds the completion date in the history when no closing date is stored", () => {
    expect(completedAt({ ...db.orders[0], closedAt: null, events: [{ at: ago(4), text: "Completed" }, { at: ago(1), text: "Review left" }] })).toBe(ago(4));
  });
});

describe("spending", () => {
  it("keeps refunds out of the total and separates work in progress", () => {
    const s = spendingOf(db, "c");
    expect([s.spent, s.inProgress, s.refunded, s.toPay[0].total]).toEqual([63000, 31500, 4200, 5250]);
    expect(s.payments.find((p) => p.orderId === "a")).toMatchObject({ price: 10000, fee: 500 });
  });
  it("shows nothing of other people's orders", () => expect(spendingOf(db, "f").payments).toEqual([]));
});

describe("chart maths", () => {
  it("covers the range without gaps and ends now", () => {
    for (const u of ["day", "week", "month"] as const) {
      const b = buckets([], rangeOf("1y", now).from, now, u);
      b.slice(1).forEach((x, i) => expect(x.start).toEqual(b[i].end));
      expect(b.at(-1)!.end).toEqual(now);
    }
    expect(buckets([], rangeOf("1y", now).from, now, "month")).toHaveLength(12);
    expect(buckets([], rangeOf("7d", now).from, now, "day")).toHaveLength(7);
  });
  it("picks round axis steps that cover the highest value", () => {
    expect(axisTicks(0)).toEqual([0]);
    for (const m of [1, 950, 123456, 9_999_999]) expect(axisTicks(m).at(-1)!).toBeGreaterThanOrEqual(m);
    expect(axisTicks(38000)).toEqual([0, 10000, 20000, 30000, 40000]);
  });
  it("writes percentages briefly", () => expect([percent(500, 10000), percent(125, 10000), percent(1, 0)]).toEqual(["5%", "1.3%", "0%"]));
});
