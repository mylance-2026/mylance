import type { Package } from "../types";

/** The same limits as the database, in words the freelancer can act on. Returns null when all is well. */
export function packageProblem(packages: Package[]): string | null {
  if (!packages.length) return "Add at least one package with a price.";
  for (const p of packages) {
    const name = `${p.tier[0].toUpperCase()}${p.tier.slice(1)} package`;
    if (!(p.priceMinor > 0)) return `${name}: enter a price.`;
    if (p.priceMinor > 10_000_000) return `${name}: the price can be at most €100,000.`;
    if (!Number.isInteger(p.deliveryDays) || p.deliveryDays < 1 || p.deliveryDays > 365) return `${name}: enter a delivery time between 1 and 365 days.`;
    if (!Number.isInteger(p.revisions) || p.revisions < 0 || p.revisions > 100) return `${name}: revisions can be between 0 and 100.`;
    if (p.description.length > 2000) return `${name}: the summary is too long.`;
    if (p.features.length > 30 || p.features.join("").length > 5000) return `${name}: list at most 30 short features.`;
  }
  return null;
}
