import { describe, expect, it } from "vitest";
import { calculateFees, bpsOf, clientFees, feeRate, isEuropeanCard, type ClientFeeSettings } from "./fees";
import { toMinorUnits, formatMinor } from "./money";
import { canTransition, assertTransition } from "./order-state";
import { canSubmitProposal, canAcceptProposal } from "./proposal";
import { assertBalanced, paymentJournal } from "./ledger";

describe("money", () => {
  it("parses by currency exponent", () => {
    expect(toMinorUnits("10.50", "INR")).toBe(1050n);
    expect(toMinorUnits("500", "JPY")).toBe(500n);
    expect(toMinorUnits("1.234", "KWD")).toBe(1234n);
    expect(() => toMinorUnits("1.5", "JPY")).toThrow();
    expect(() => toMinorUnits("-1", "USD")).toThrow();
  });
  it("accepts amounts the way people write them", () => {
    const eur = (s: string) => toMinorUnits(s, "EUR");
    for (const s of ["49,99", "49.99", " 49,99 €", "€49.99"]) expect(eur(s)).toBe(4999n);
    for (const s of ["25000", "25 000", "25\u202f000", "25,000", "25.000", "25.000,00", "25,000.00", "25 000,00"]) expect(eur(s)).toBe(2_500_000n);
    expect(eur("1,234,567.5")).toBe(123_456_750n);
    expect(eur("0,5")).toBe(50n);
    for (const s of ["", "abc", "1,23,4", "1.2.3", "12 34", "0.123", "1,2345", "1.234,567", "5-10", "1e5"]) expect(() => eur(s), s).toThrow();  });
  it("formats", () => {
    expect(formatMinor(1050n, "inr")).toBe("10.50 INR");
    expect(formatMinor(5n, "USD")).toBe("0.05 USD");
  });
});

describe("fees", () => {
  const r = { clientFeeBps: 400, freelancerFeeBps: 400 };
  it("computes 4% + 4%", () => {
    const f = calculateFees(100_000n, "INR", r);
    expect(f.clientTotal).toBe(104_000n);
    expect(f.freelancerNet).toBe(96_000n);
    expect(f.platformGross).toBe(8_000n);
  });
  it("rounds half up with integers", () => {
    expect(bpsOf(1n, 5000)).toBe(1n);
    expect(bpsOf(1n, 4999)).toBe(0n);
  });
  it("rejects bad input", () => {
    expect(() => calculateFees(0n, "USD", r)).toThrow();
    expect(() => bpsOf(1n, 10_001)).toThrow();
  });
});

describe("order state", () => {
  it("allows legitimate and blocks illegal transitions", () => {
    expect(canTransition("pending_payment", "payment_confirmed", "system")).toBe(true);
    expect(canTransition("pending_payment", "payment_confirmed", "freelancer")).toBe(false);
    expect(canTransition("delivered", "completed", "freelancer")).toBe(false);
    expect(canTransition("completed", "in_progress", "admin")).toBe(false);
    expect(() => assertTransition("in_progress", "completed", "client")).toThrow();
  });
});

describe("proposals", () => {
  const base = { projectOwnerId: "o", projectStatus: "published" as const, freelancerId: "f", existingActiveProposal: false };
  it("enforces eligibility", () => {
    expect(canSubmitProposal(base).ok).toBe(true);
    expect(canSubmitProposal({ ...base, freelancerId: "o" }).reason).toBe("own_project");
    expect(canSubmitProposal({ ...base, existingActiveProposal: true }).reason).toBe("duplicate");
    expect(canSubmitProposal({ ...base, projectStatus: "draft" }).ok).toBe(false);
  });
  it("only the owner accepts an active proposal", () => {
    expect(canAcceptProposal("o", "o", "submitted")).toBe(true);
    expect(canAcceptProposal("x", "o", "submitted")).toBe(false);
    expect(canAcceptProposal("o", "o", "withdrawn")).toBe(false);
  });
});

describe("ledger", () => {
  it("balances the payment journal", () => {
    const f = calculateFees(100_001n, "USD", { clientFeeBps: 400, freelancerFeeBps: 400 });
    expect(() => assertBalanced(paymentJournal(f.baseAmount, f.clientFee, f.freelancerFee, "USD"))).not.toThrow();
  });
  it("rejects an unbalanced journal", () => {
    expect(() => assertBalanced([{ account: "a", debit: 5n, credit: 0n, currency: "USD" }])).toThrow();
  });
});

describe("the client's two fees", () => {
  const rules = { clientFeeBps: 800, clientDiscountBps: 300, clientMinFeeMinor: 300, clientSmallBelowMinor: 2_000, clientSmallExtraMinor: 100, clientDiscountFromMinor: 6_000 };
  const both = (base: number, s: ClientFeeSettings = rules) => { const f = clientFees(base, s); return [f.full, f.low]; };
  it("is 8%, or 5% with the discount", () => {
    expect(both(10_000)).toEqual([800, 500]);
    expect(both(10_000, { clientFeeBps: 800, clientDiscountBps: 300 })).toEqual([800, 500]);
    expect(both(10_000, { clientFeeBps: 500 })).toEqual([500, 500]);
  });
  it("gives no discount under 60 euros, whatever the card", () => {
    expect([500, 1_999, 2_000, 3_750, 5_000, 5_999, 6_000].map((b) => both(b))).toEqual([[400, 400], [400, 400], [300, 300], [300, 300], [400, 400], [480, 480], [480, 300]]);
  });
  it("names the rate, or the minimum", () => expect([feeRate(10_000, 800, 800), feeRate(2_000, 300, 800)]).toEqual(["8%", "minimum"]));
  it("counts a card as European by its country, never by guessing", () => {
    expect(["FR", "de", "IS", "RE"].every(isEuropeanCard)).toBe(true);
    expect(["GB", "CH", "US", "IN", "", null, undefined].some(isEuropeanCard)).toBe(false);
  });
});
