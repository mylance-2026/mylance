interface Side { total: string; fee: string; rate: string }

/**
 * The two totals a client can pay. The full fee is always named as the standard one and the lower
 * one as a discount: French law allows a discount for a way of paying, not an extra charge for one.
 */
export function FeeChoice({ low, full }: { low: Side; full: Side }) {
  const row = (title: string, s: Side, main: boolean) => (
    <div className={`flex items-baseline justify-between gap-4 rounded-2xl border p-3 ${main ? "border-primary" : "border-line"}`}>
      <dt><span className="block font-medium">{title}</span><span className="text-muted">Service fee {s.fee} ({s.rate})</span></dt>
      <dd className={`shrink-0 font-bold ${main ? "text-base" : ""}`}>{s.total}</dd>
    </div>
  );
  return (
    <div className="mt-4 text-sm first:mt-0">
      <dl className="space-y-2">
        {row("European card or bank transfer", low, true)}
        {row("Any other card", full, false)}
      </dl>
      <p className="mt-2 text-xs text-muted">The standard fee is {full.rate}. European cards and euro bank transfers get a discount.</p>
    </div>
  );
}
