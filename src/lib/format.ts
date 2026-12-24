import { formatMinor, minorUnitExponent } from "./domain/money";

export const money = (minor: number, currency: string) => formatMinor(BigInt(minor), currency);
export const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** €1,234.50 or ₹91,200.00: easier to read than `money` where a page is mostly numbers. */
export const nice = (minor: number, currency: string, digits?: number) =>
  new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(minor / 10 ** minorUnitExponent(currency));
