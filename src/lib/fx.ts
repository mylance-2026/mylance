"use client";

import { useEffect, useState } from "react";
import { BASE_CURRENCY } from "./domain/money";

/**
 * Display-only conversion from EUR into the visitor's own currency, for estimates such as
 * "≈ ₹9,150". Balances and payouts stay in EUR; the exact amount is fixed when money is sent.
 * Rates come from a free public feed and are cached for the session; on any failure, nothing is shown.
 */
const BY_COUNTRY: Record<string, string> = {
  IN: "INR", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", SG: "SGD", AE: "AED", SA: "SAR", JP: "JPY",
  CN: "CNY", HK: "HKD", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", ZA: "ZAR", BR: "BRL", MX: "MXN",
  PK: "PKR", BD: "BDT", LK: "LKR", NP: "NPR", PH: "PHP", ID: "IDR", MY: "MYR", TH: "THB", VN: "VND", NG: "NGN",
  KE: "KES", EG: "EGP", TR: "TRY", KR: "KRW",
};
const EURO = new Set(["FR", "DE", "ES", "IT", "NL", "BE", "PT", "IE", "AT", "FI", "GR", "LU", "SK", "SI", "EE", "LV", "LT", "MT", "CY", "HR"]);

export function currencyFor(country: string | undefined): string {
  const c = (country || (typeof navigator !== "undefined" ? navigator.language.split("-")[1] : "") || "").toUpperCase();
  if (EURO.has(c)) return BASE_CURRENCY;
  return BY_COUNTRY[c] ?? BASE_CURRENCY;
}

let rates: Promise<Record<string, number> | null> | null = null;
function loadRates() {
  rates ??= fetch(`https://open.er-api.com/v6/latest/${BASE_CURRENCY}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (j && j.result === "success" ? (j.rates as Record<string, number>) : null))
    .catch(() => null);
  return rates;
}

/** "≈ ₹9,150" for an EUR amount in minor units, or null while loading, when unavailable, or when the currency is EUR. */
export function useLocalEstimate(eurMinor: number, country?: string): string | null {
  const target = currencyFor(country);
  const [rate, setRate] = useState<number | null>(null);
  useEffect(() => {
    if (target === BASE_CURRENCY) return;
    let live = true;
    void loadRates().then((r) => { if (live) setRate(r?.[target] ?? null); });
    return () => { live = false; };
  }, [target]);
  if (target === BASE_CURRENCY || rate == null) return null;
  const value = (eurMinor / 100) * rate;
  return "≈ " + new Intl.NumberFormat(undefined, { style: "currency", currency: target, maximumFractionDigits: value >= 100 ? 0 : 2 }).format(value);
}
