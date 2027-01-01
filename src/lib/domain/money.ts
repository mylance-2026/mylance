/** All amounts are integers in minor units. No floats in authoritative math. */
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP", "UGX"]);
const THREE_DECIMAL = new Set(["BHD", "KWD", "OMR", "JOD", "TND"]);

export function minorUnitExponent(currency: string): number {
  const c = currency.toUpperCase();
  if (!/^[A-Z]{3}$/.test(c)) throw new Error(`Invalid currency: ${currency}`);
  return ZERO_DECIMAL.has(c) ? 0 : THREE_DECIMAL.has(c) ? 3 : 2;
}

/**
 * Puts an amount as people type it into the form 1234.56: "49,99", "1 000", "25.000", "1,234.56" and "€50" all work.
 * One separator followed by exactly three digits marks thousands, because no price has three decimals
 * (except in the few currencies that do).
 */
function plainAmount(typed: string, exp: number): string {
  const t = typed.trim().replace(/^€\s*|\s*€$/g, "").replace(/(\d)[\s'’](?=\d{3}(\D|$))/g, "$1");
  const last = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
  if (last < 0) return t;
  const sep = t[last], whole = t.slice(0, last), frac = t.slice(last + 1);
  const grouped = (s: string, g: string) => new RegExp(`^[1-9]\\d{0,2}(\\${g}\\d{3})+$`).test(s);
  const other = sep === "." ? "," : ".";
  if (whole.includes(other)) return grouped(whole, other) ? `${whole.replaceAll(other, "")}.${frac}` : "";
  if (grouped(t, sep) && (exp !== 3 || whole.includes(sep))) return t.replaceAll(sep, "");
  return `${whole}.${frac}`;
}

export function toMinorUnits(major: string, currency: string): bigint {
  const exp = minorUnitExponent(currency);
  const m = /^(\d+)(?:\.(\d+))?$/.exec(plainAmount(major, exp));
  if (!m) throw new Error("Invalid amount");
  const frac = m[2] ?? "";
  if (frac.length > exp) throw new Error("Too many decimal places");
  return BigInt(m[1] + frac.padEnd(exp, "0"));
}

export function formatMinor(minor: bigint, currency: string): string {
  const exp = minorUnitExponent(currency);
  const neg = minor < 0n;
  const s = (neg ? -minor : minor).toString().padStart(exp + 1, "0");
  const body = exp ? `${s.slice(0, -exp)}.${s.slice(-exp)}` : s;
  return `${neg ? "-" : ""}${body} ${currency.toUpperCase()}`;
}

/** Every price, balance and fee on Mylance is held in this currency. Other currencies are display-only. */
export const BASE_CURRENCY = "EUR";
