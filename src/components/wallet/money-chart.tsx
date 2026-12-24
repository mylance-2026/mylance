"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisTicks, type Bucket, type Unit } from "@/lib/domain/wallet";
import { nice } from "@/lib/format";

const TOP = 14, BOTTOM = 28, LEFT = 4;
const short: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en", o);

/** "12 Dec", "1 – 7 Dec", "December 2026" or "2026", depending on how much time one step covers. */
function when(b: Bucket, unit: Unit) {
  if (unit === "year") return String(b.start.getFullYear());
  if (unit === "month") return fmt(b.start, { month: "long", year: "numeric" });
  if (unit === "day") return fmt(b.start, { weekday: "short", ...short });
  const last = new Date(b.end.getTime() - 1);
  return `${fmt(b.start, short)} – ${fmt(last, short)}`;
}
const tick = (b: Bucket, unit: Unit, long: boolean) =>
  unit === "year" ? String(b.start.getFullYear()) : unit === "month" || long ? fmt(b.start, { month: "short" }) : fmt(b.start, short);

/**
 * The wallet's chart, in the theme's own colours. "line" draws the running balance like a price
 * chart; "bars" draws the money of each step. Move along it (finger, mouse or arrow keys) to read
 * a moment; the same numbers are in the table under it.
 */
export function MoneyChart({ data, unit, kind, currency, label, inLabel, outLabel }: {
  data: Bucket[]; unit: Unit; kind: "line" | "bars"; currency: string; label: string; inLabel: string; outLabel?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 280 });
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const value = (b: Bucket) => (kind === "line" ? b.balance : b.in);
  const ticks = axisTicks(Math.max(0, ...data.map(value)));
  const max = ticks.at(-1) || 1;
  const labels = ticks.map((t) => nice(t, currency, 0));
  const right = Math.max(...labels.map((l) => l.length)) * 7.2 + 12;
  const plotW = Math.max(1, w - LEFT - right), plotH = h - TOP - BOTTOM;
  const slot = plotW / data.length;
  const x = (i: number) => (kind === "bars" ? LEFT + slot * (i + 0.5) : LEFT + (data.length > 1 ? (plotW * i) / (data.length - 1) : plotW));
  const y = (v: number) => TOP + plotH * (1 - v / max);
  const base = y(0);
  const line = data.map((b, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(b.balance).toFixed(1)}`).join("");
  const barW = Math.min(24, Math.max(2, slot - Math.max(2, slot * 0.3)));

  // Months only on long stretches; otherwise as many dates as fit without touching.
  const longSpan = unit === "week" && data.length > 26;
  const months = longSpan ? data.map((b, i) => (i === 0 || b.start.getMonth() !== data[i - 1].start.getMonth() ? i : -1)).filter((i) => i >= 0) : data.map((_, i) => i);
  const every = Math.max(1, Math.ceil(months.length / Math.max(2, Math.floor(plotW / 72))));
  const dates = months.filter((_, i) => i % every === 0).filter((i) => x(i) < LEFT + plotW - 14 || i === data.length - 1);

  const cur = at != null && at < data.length ? data[at] : null;
  const pick = (e: PointerEvent) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT;
    const i = kind === "bars" ? Math.floor(px / slot) : Math.round((px / plotW) * (data.length - 1));
    setAt(Math.min(data.length - 1, Math.max(0, i)));
  };
  const keys = (e: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (move) { e.preventDefault(); setAt((i) => Math.min(data.length - 1, Math.max(0, (i ?? data.length) + move))); }
    if (e.key === "Escape") setAt(null);
  };

  return (
    <>
      <div
        ref={box} role="img" tabIndex={0} aria-label={`${label}. Use the left and right arrow keys to read each date.`}
        className="relative h-[230px] w-full touch-pan-y rounded-lg sm:h-[300px] xl:h-[340px]"
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} onKeyDown={keys} onBlur={() => setAt(null)}
      >
        {w > 0 && (
          <svg width={w} height={h} aria-hidden className="block overflow-visible">
            {ticks.map((t, i) => (
              <g key={t}>
                <line x1={LEFT} x2={LEFT + plotW} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
                <text x={w} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px] tabular-nums">{labels[i]}</text>
              </g>
            ))}
            {dates.map((i) => (
              <text key={i} x={x(i)} y={h - 6} textAnchor={kind === "line" && i === 0 ? "start" : i === data.length - 1 && kind === "line" ? "end" : "middle"} className="fill-muted text-[11px]">{tick(data[i], unit, longSpan)}</text>
            ))}
            {kind === "line" ? (
              <>
                <path d={`${line}L${x(data.length - 1)},${base}L${x(0)},${base}Z`} fill="var(--accent)" opacity={0.1} />
                <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {cur && <line x1={x(at!)} x2={x(at!)} y1={TOP} y2={base} stroke="var(--text-secondary)" strokeWidth={1} />}
                <circle cx={x(cur ? at! : data.length - 1)} cy={y((cur ?? data.at(-1)!).balance)} r={5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
              </>
            ) : data.map((b, i) => {
              const top = y(b.in), r = Math.min(4, barW / 2, base - top);
              return b.in > 0 && (
                <path key={i} fill="var(--accent)" opacity={cur && i !== at ? 0.45 : 1}
                  d={`M${x(i) - barW / 2},${base}V${top + r}q0,${-r} ${r},${-r}h${barW - 2 * r}q${r},0 ${r},${r}V${base}Z`} />
              );
            })}
          </svg>
        )}
        {cur && w > 0 && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 min-w-40 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lg"
            style={x(at!) > w / 2 ? { right: w - x(at!) + 12 } : { left: x(at!) + 12 }}
          >
            <p className="text-muted">{when(cur, unit)}</p>
            <p className="mt-0.5 text-base font-semibold text-fg">{nice(value(cur), currency)}</p>
            {kind === "line" && cur.in > 0 && <p className="mt-1 flex justify-between gap-4 text-muted">{inLabel}<strong className="text-fg">+{nice(cur.in, currency)}</strong></p>}
            {kind === "line" && cur.out > 0 && <p className="mt-1 flex justify-between gap-4 text-muted">{outLabel}<strong className="text-fg">−{nice(cur.out, currency)}</strong></p>}
          </div>
        )}
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-block cursor-pointer text-xs text-muted hover:text-fg">Show these numbers as a table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="sticky top-0 bg-elevated text-muted"><tr><th className="px-3 py-2 font-medium">Date</th><th className="px-3 py-2 text-right font-medium">{inLabel}</th>{outLabel && <th className="px-3 py-2 text-right font-medium">{outLabel}</th>}{kind === "line" && <th className="px-3 py-2 text-right font-medium">Balance</th>}</tr></thead>
            <tbody>{data.map((b, i) => ({ b, i })).filter(({ b, i }) => b.in || b.out || i === data.length - 1).reverse().map(({ b, i }) => (
              <tr key={i} className="border-t border-line"><td className="px-3 py-2">{when(b, unit)}</td><td className="px-3 py-2 text-right">{nice(b.in, currency)}</td>{outLabel && <td className="px-3 py-2 text-right">{nice(b.out, currency)}</td>}{kind === "line" && <td className="px-3 py-2 text-right">{nice(b.balance, currency)}</td>}</tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </>
  );
}
