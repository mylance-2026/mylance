/** Rates are basis points (500 = 5%). Rounding: half-up, integer only. */
export interface FeeRates {
  clientFeeBps: number;
  freelancerFeeBps: number;
}
export interface FeeBreakdown extends FeeRates {
  currency: string;
  baseAmount: bigint;
  clientFee: bigint;
  freelancerFee: bigint;
  clientTotal: bigint;
  freelancerNet: bigint;
  platformGross: bigint;
}

export function bpsOf(amount: bigint, bps: number): bigint {
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) throw new Error("Invalid bps");
  return (amount * BigInt(bps) + 5_000n) / 10_000n;
}

const larger = (a: bigint, b: bigint) => (a > b ? a : b);

/** What decides the client's fee, set in Admin > Settings. Amounts are in cents; 0 or missing means off. */
export interface ClientFeeSettings {
  clientFeeBps: number;
  clientDiscountBps?: number;
  /** The discount is for prices from this one; smaller orders always pay the standard fee. */
  clientDiscountFromMinor?: number;
  /** Least fee, plus an extra on orders under a price. */
  clientMinFeeMinor?: number; clientSmallBelowMinor?: number; clientSmallExtraMinor?: number;
}
/** The client's two possible fees on a price: the standard one, and the lower one for a European card or bank transfer. Same rules as the database. */
export function clientFees(baseMinor: number, s: ClientFeeSettings): { full: number; low: number; discountBps: number } {
  const base = BigInt(baseMinor);
  const min = BigInt((s.clientMinFeeMinor ?? 0) + (baseMinor < (s.clientSmallBelowMinor ?? 0) ? s.clientSmallExtraMinor ?? 0 : 0));
  const discountBps = baseMinor < (s.clientDiscountFromMinor ?? 0) ? 0 : Math.min(s.clientDiscountBps ?? 0, s.clientFeeBps);
  return { full: Number(larger(bpsOf(base, s.clientFeeBps), min)), low: Number(larger(bpsOf(base, s.clientFeeBps - discountBps), min)), discountBps };
}

/** `minFee` is the least a client pays in fees, for small orders. 0 switches it off. */
export function calculateFees(base: bigint, currency: string, rates: FeeRates, minFee = 0n): FeeBreakdown {
  if (base <= 0n) throw new Error("Amount must be positive");
  const clientFee = larger(bpsOf(base, rates.clientFeeBps), minFee);
  const freelancerFee = bpsOf(base, rates.freelancerFeeBps);
  return {
    currency: currency.toUpperCase(),
    baseAmount: base,
    clientFee,
    freelancerFee,
    clientTotal: base + clientFee,
    freelancerNet: base - freelancerFee,
    platformGross: clientFee + freelancerFee,
    ...rates,
  };
}

/** The rate behind a fee, for labels: "8%", or "minimum" when a small order pays the minimum fee instead. */
export const feeRate = (baseMinor: number, feeMinor: number, bps: number) =>
  BigInt(feeMinor) > bpsOf(BigInt(baseMinor), bps) ? "minimum" : `${bps / 100}%`;

/**
 * European Economic Area, where Stripe charges its low card price, with the French overseas
 * departments. The United Kingdom and Switzerland are not part of it.
 */
const EEA = new Set(
  "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GP GF MQ RE YT MF".split(" "),
);
/** A card counts as European by the country of the bank that issued it. Unknown means no. */
export const isEuropeanCard = (country: string | null | undefined) => EEA.has((country ?? "").toUpperCase());
