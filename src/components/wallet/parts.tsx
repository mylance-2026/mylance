"use client";

import { ArrowDownRight, ArrowUpRight, ChevronDown, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { nice } from "@/lib/format";
import { RANGES, type RangeId } from "@/lib/domain/wallet";

/** A row of choices where exactly one is on. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-fg/5 p-1 [scrollbar-width:none]">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${id === value ? "bg-surface text-fg shadow-sm ring-1 ring-line" : "text-muted hover:text-fg"}`}>{text}</button>
      ))}
    </div>
  );
}
/** "in the last 30 days", "in the last year". */
export const periodName = (id: RangeId) => (id === "1y" ? "year" : RANGES.find(([r]) => r === id)![1]);
export const RangePicker = ({ value, onChange }: { value: RangeId; onChange: (v: RangeId) => void }) => <Choice label="Time range" options={RANGES} value={value} onChange={onChange} />;

/** "▲ €120.00 more than the 30 days before". Hidden when there is nothing to compare. */
export function Trend({ now, before, period, neutral }: { now: number; before: number | null; period: string; neutral?: boolean }) {
  if (!before) return null;
  const d = now - before;
  const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
  const tone = neutral || d === 0 ? "text-muted" : d > 0 ? "text-success" : "text-danger";
  return (
    <p className="flex items-center gap-1 text-sm text-muted">
      <Icon size={16} aria-hidden className={`shrink-0 ${tone}`} />
      <span>{d === 0 ? `Same as the ${period} before` : <><strong className={tone}>{nice(Math.abs(d), "EUR")}</strong> {d > 0 ? "more" : "less"} than the {period} before</>}</span>
    </p>
  );
}

export function Panel({ title, note, action, children, className = "" }: { title: string; note?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-4 sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{title}</h2>{note && <p className="mt-0.5 text-sm text-muted">{note}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A label on the left and an amount on the right, for the small calculations. */
export function Line({ k, v, strong, hint }: { k: string; v: string; strong?: boolean; hint?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? "border-t border-line pt-2 font-semibold text-fg" : "text-muted"}`}>
      <dt>{k}{hint && <span className="ml-1.5 text-xs text-muted">{hint}</span>}</dt>
      <dd className="whitespace-nowrap tabular-nums text-fg">{v}</dd>
    </div>
  );
}

/** One movement of money: a line that opens to show how the amount was worked out. */
export function MoneyRow({ icon, title, sub, amount, amountNote, tone = "text-fg", children }: { icon: ReactNode; title: string; sub: string; amount: string; amountNote?: ReactNode; tone?: string; children: ReactNode }) {
  return (
    <li>
      <details className="group/row">
        <summary className="flex cursor-pointer list-none items-center gap-3 py-3">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fg/5 text-muted">{icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{title}</span>
            <span className="block truncate text-xs text-muted">{sub}</span>
          </span>
          <span className="shrink-0 text-right">
            <span className={`block text-sm font-semibold tabular-nums ${tone}`}>{amount}</span>
            {amountNote && <span className="block text-xs text-muted">{amountNote}</span>}
          </span>
          <ChevronDown size={16} aria-hidden className="shrink-0 text-muted transition-transform group-open/row:rotate-180" />
        </summary>
        <div className="mb-3 rounded-xl bg-fg/5 p-4 text-sm sm:ml-13">{children}</div>
      </details>
    </li>
  );
}

/** Shows the first rows of a long list, and the rest on request. */
export const PAGE = 8;
export function More({ hidden, onClick }: { hidden: number; onClick: () => void }) {
  return hidden > 0 ? <button type="button" className="btn-secondary mt-3" onClick={onClick}>Show {hidden} more</button> : null;
}
export const day = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
