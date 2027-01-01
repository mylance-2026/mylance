import type { Db, OrderRec } from "../demo/store";

/** The moments an order waits for. Shown on the pages; the database (migration 0021) applies them. */
type Settings = Pick<Db["settings"], "autoCompleteDays" | "payoutHoldDays" | "startLimitDays">;
const plus = (iso: string, days: number) => new Date(new Date(iso).getTime() + days * 86_400_000);

export const AUTO_DAYS = 7, HOLD_DAYS = 14, START_DAYS = 5;

/** A paid order that is not started by then is refunded. */
export const startBy = (o: OrderRec, s: Settings) => (o.status === "payment_confirmed" && o.paidAt && !o.contested ? plus(o.paidAt, s.startLimitDays ?? START_DAYS) : null);

/** A delivery without an answer is approved then. Paused while a cancellation request waits, and counted again after a refusal. */
export function reviewEnds(o: OrderRec, s: Settings): Date | null {
  const delivery = o.deliveries.at(-1);
  if (o.status !== "delivered" || !delivery || o.contested || openCancellation(o)) return null;
  const refused = (o.cancellations ?? []).filter((c) => c.status === "refused" && c.answeredAt).map((c) => c.answeredAt!);
  return plus([delivery.at, ...refused].sort((a, b) => new Date(a).getTime() - new Date(b).getTime()).at(-1)!, s.autoCompleteDays ?? AUTO_DAYS);
}

export const openCancellation = (o: OrderRec) => (o.cancellations ?? []).find((c) => c.status === "open");

/** When the earnings of an order completed at `at` can be withdrawn. */
export const clearsAt = (at: string, s: Settings) => plus(at, s.payoutHoldDays ?? HOLD_DAYS);
