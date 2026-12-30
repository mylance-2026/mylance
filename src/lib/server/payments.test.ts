import { describe, expect, it } from "vitest";
import { settlePayment } from "./payments";

/** Just enough of the Supabase client for settlePayment. */
function fake(order: Record<string, unknown> | null) {
  const s = { order, payments: new Map<string, Record<string, unknown>>(), audit: [] as string[], moves: 0 };
  const from = (table: string) => {
    const where: Record<string, unknown> = {};
    let patch: Record<string, unknown> | null = null;
    const run = () => {
      if (patch && s.order && (where.status === undefined || where.status === s.order.status)) Object.assign(s.order, patch);
      return { data: table === "orders" ? s.order && { ...s.order } : s.payments.get(String(where.provider_ref)) ?? null, error: null };
    };
    const b = {
      select: () => b, update: (p: Record<string, unknown>) => { patch = p; return b; },
      eq: (k: string, v: unknown) => { where[k] = v; return b; },
      maybeSingle: async () => run(),
      insert: async (r: { action: string }) => { s.audit.push(r.action); return { error: null }; },
      upsert: async (r: Record<string, unknown>) => { s.payments.set(String(r.provider_ref), r); return { error: null }; },
      then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
    };
    return b;
  };
  const rpc = async () => { s.moves++; if (s.order!.status !== "pending_payment") return { error: {} }; s.order!.status = "payment_confirmed"; return { error: null }; };
  return { s, db: { from, rpc } as never };
}
const order = () => ({ id: "o", status: "pending_payment", currency: "EUR", base_minor: 10000, client_fee_minor: 800, client_discount_minor: 300, discount_applied: false });
const paid = (paidMinor: number, discountMinor: number, ref = "pi_1") => ({ orderId: "o", ref, paidMinor, currency: "eur", discountMinor, how: "x" });

describe("settlePayment", () => {
  it("starts the order for the full price and for the discounted price", async () => {
    for (const [amount, discount] of [[10800, 0], [10500, 300]]) {
      const { s, db } = fake(order());
      expect(await settlePayment(db, paid(amount, discount))).toBe("paid");
      expect([s.order!.status, s.order!.discount_applied, s.payments.size]).toEqual(["payment_confirmed", discount > 0, 1]);
    }
  });
  it("does nothing more when the same payment is reported twice", async () => {
    const { s, db } = fake(order());
    await settlePayment(db, paid(10500, 300));
    expect(await settlePayment(db, paid(10500, 300))).toBe("paid");
    expect([s.moves, s.audit.length, s.payments.size]).toEqual([1, 0, 1]);
  });
  it("sends a wrong amount or an invented discount to review instead of starting the order", async () => {
    for (const [amount, discount] of [[10500, 0], [10800, 300], [100, 10700]]) {
      const { s, db } = fake(order());
      expect(await settlePayment(db, paid(amount, discount))).toBe("review");
      expect([s.order!.status, s.audit]).toEqual(["pending_payment", ["payment.amount_mismatch"]]);
    }
  });
  it("records a second payment for the same order and flags it", async () => {
    const { s, db } = fake(order());
    await settlePayment(db, paid(10500, 300));
    expect(await settlePayment(db, paid(10500, 300, "cs_2"))).toBe("review");
    expect([s.payments.size, s.audit]).toEqual([2, ["payment.order_not_pending"]]);
  });
  it("ignores an unknown order", async () => expect(await settlePayment(fake(null).db, paid(1, 0))).toBe("ignored"));
});
