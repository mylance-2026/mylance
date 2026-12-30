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

/** The least a client pays in fees on an order: a minimum, plus the card costs on very small orders. */
export function minClientFee(baseMinor: number, s: { clientMinFeeMinor?: number; clientSmallBelowMinor?: number; clientSmallExtraMinor?: number }): bigint {
  return BigInt((s.clientMinFeeMinor ?? 0) + (baseMinor < (s.clientSmallBelowMinor ?? 0) ? s.clientSmallExtraMinor ?? 0 : 0));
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

/** What a client saves by paying with a European card or a bank transfer. Same rounding as the database. */
export function clientDiscount(base: bigint, clientFeeBps: number, discountBps: number, minFee = 0n): bigint {
  return larger(bpsOf(base, clientFeeBps), minFee) - larger(bpsOf(base, clientFeeBps - Math.min(discountBps, clientFeeBps)), minFee);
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
