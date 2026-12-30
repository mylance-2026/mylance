import type { OrderStatus } from "../types";

/** The freelancer is reminded after this many days of silence. Keep in step with remind_order_updates() in migration 0016. */
export const UPDATE_EVERY_DAYS = 2;
/** Choices for "how far along are you". 100% is the delivery itself, so an update stops before it. */
export const PERCENTS = [10, 25, 50, 75, 90] as const;
export const DAILY_UPDATES = 10;

/** Updates are posted while the freelancer is working (the database enforces the same list). */
export const canPostUpdate = (s: OrderStatus) => s === "in_progress" || s === "revision_requested";

/** How far the order is: the latest estimate, or 100 once the work is delivered. */
export function progressOf(o: { status: OrderStatus; updates?: { percent: number }[] }): number {
  if (o.status === "delivered" || o.status === "completed") return 100;
  return o.updates?.at(-1)?.percent ?? 0;
}

/** Whole days from today until a yyyy-mm-dd deadline; negative when it has passed, null without one. */
export function daysLeft(deadline: string | undefined, now: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline ?? "");
  if (!m) return null;
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}
export function deadlineText(days: number): string {
  if (days === 0) return "Due today";
  const n = Math.abs(days);
  return `${n} day${n === 1 ? "" : "s"} ${days > 0 ? "left" : "late"}`;
}
