import { describe, expect, it } from "vitest";
import { sendDueRefunds } from "./refunds";
import { StripeError } from "./stripe";

const due = (ref: string) => [{ id: "p1", order_id: "o1", provider_ref: ref, refund_attempts: 2, orders: { client_id: "c1" } }];
function setup(ref: string, answer: (path: string) => unknown) {
  const done: unknown[] = [], calls: unknown[][] = [];
  const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: due(ref) }).then(ok) };
  for (const k of ["select", "eq", "lte", "order", "limit"]) q[k] = () => q;
  const db = { from: () => q, rpc: async (_: string, a: unknown) => { done.push(a); return {}; }, auth: { admin: { getUserById: async () => ({ data: { user: { email: "c@t.dev" } } }) } } };
  const call = async (...a: unknown[]) => { calls.push(a); const r = answer(String(a[0])); if (r instanceof Error) throw r; return r; };
  return { done, calls, run: () => sendDueRefunds(db as never, call as never) };
}

describe("sendDueRefunds", () => {
  it("refunds a card payment in full, with a key that belongs to this try", async () => {
    const t = setup("pi_1", () => ({}));
    expect(await t.run()).toBe(1);
    expect(t.calls).toEqual([["refunds", { payment_intent: "pi_1", instructions_email: undefined, metadata: { order_id: "o1" } }, "refund-p1-2"]]);
    expect(t.done).toEqual([{ p_payment: "p1", p_ok: true }]);
  });
  it("finds the payment of a bank transfer and tells Stripe whom to ask", async () => {
    const t = setup("cs_1", (path) => (path.startsWith("checkout") ? { payment_intent: "pi_9" } : {}));
    await t.run();
    expect(t.calls[1][1]).toMatchObject({ payment_intent: "pi_9", instructions_email: "c@t.dev" });
  });
  it("reports a refusal, accepts an earlier refund, and waits when Stripe does not answer", async () => {
    const refused = setup("pi_1", () => new StripeError("Not enough money", "balance_insufficient"));
    expect(await refused.run()).toBe(0);
    expect(refused.done).toEqual([{ p_payment: "p1", p_ok: false, p_error: "Not enough money" }]);
    const again = setup("pi_1", () => new StripeError("Already refunded", "charge_already_refunded"));
    await again.run();
    expect(again.done).toEqual([{ p_payment: "p1", p_ok: true }]);
    const silent = setup("pi_1", () => new TypeError("fetch failed"));
    await silent.run();
    expect(silent.done).toEqual([]);
  });
});
