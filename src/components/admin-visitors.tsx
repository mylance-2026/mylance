"use client";

import { useEffect, useState } from "react";
import { LIVE } from "@/lib/backend";
import { supabase } from "@/lib/supabase/browser";
import { Eye } from "lucide-react";
import { PageBand } from "./page-band";
import { Loading } from "./guards";

interface Count { name: string; count: number }
interface Report {
  days: { day: string; visits: number; views: number; unsure: number; bots: number }[];
  pages: Count[]; sources: Count[]; devices: Count[]; bots: Count[];
}
const RANGES = [7, 30, 90];
const n = (x: number) => x.toLocaleString("en-GB");
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function AdminVisitors() {
  const [range, setRange] = useState(30);
  const [result, setResult] = useState<{ range: number; report: Report | null } | null>(null);
  useEffect(() => {
    if (!LIVE) return;
    let stale = false;
    void supabase().rpc("visitor_report", { p_days: range }).then(({ data, error }) => {
      if (!stale) setResult({ range, report: error ? null : (data as Report) });
    });
    return () => { stale = true; };
  }, [range]);

  return (
    <>
      <PageBand icon={Eye} eyebrow="Admin" title="Visitors" actions={
        <div role="group" aria-label="Period" className="flex gap-2">
          {RANGES.map((r) => <button key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)} className={`${r === range ? "btn-primary" : "btn-secondary"} px-4 py-2`}>{r} days</button>)}
        </div>
      } />
      {!LIVE ? <p className="card p-6 text-sm text-muted">Visitors are counted on the real site only.</p>
        : !result ? <Loading />
        : !result.report ? <p className="card p-6 text-sm text-muted">The numbers could not be loaded. If the site was just updated, the database update for visitor statistics may still be missing.</p>
        : <ReportView r={result.report} />}
    </>
  );
}

export function ReportView({ r }: { r: Report }) {
  const sum = (k: "visits" | "views" | "unsure" | "bots") => r.days.reduce((a, d) => a + d[k], 0);
  const tiles = [
    { label: "Visits by people", value: sum("visits"), note: "They moved, tapped or typed." },
    { label: "Pages they viewed", value: sum("views"), note: "By those same people." },
    { label: "Unclear visits", value: sum("unsure"), note: "Opened a page and did nothing. Often bots." },
    { label: "Bot page loads", value: sum("bots"), note: "Search engines, AI crawlers and scripts." },
  ];
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tiles.map((t) => <li key={t.label} className="card p-5"><p className="text-sm text-muted">{t.label}</p><p className="mt-2 text-2xl font-bold">{n(t.value)}</p><p className="mt-1 text-xs text-muted">{t.note}</p></li>)}
      </ul>
      <Days days={r.days} />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <List title="Most viewed pages" unit="Views" rows={r.pages} />
        <List title="Where people come from" unit="Visits" rows={r.sources} />
        <List title="Phone or computer" unit="Visits" rows={r.devices} />
        <List title="Bots" unit="Page loads" rows={r.bots} />
      </div>
      <p className="mt-6 text-sm text-muted">
        A visit is one arrival on the site, so someone who comes twice counts twice. Your own visits are not counted while you are logged in as admin.
        To track a flyer or an ad, add a tag to its link, for example mylance.in/?utm_source=flyer, and it appears under where people come from.
      </p>
    </>
  );
}

function Days({ days }: { days: Report["days"] }) {
  const [on, setOn] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.visits));
  const shown = on === null ? null : days[on];
  return (
    <section className="card mt-6 p-5" aria-labelledby="per-day">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="per-day" className="font-semibold">Visits by people, per day</h2>
        <p className="text-sm text-muted" aria-live="polite">{shown ? `${day(shown.day)}: ${n(shown.visits)} visits, ${n(shown.views)} pages` : `Busiest day: ${n(Math.max(0, ...days.map((d) => d.visits)))}`}</p>
      </div>
      <div className="mt-4 flex h-40 border-b border-line" onMouseLeave={() => setOn(null)} aria-hidden>
        {days.map((d, i) => (
          <div key={d.day} className="flex h-full min-w-0 flex-1 items-end justify-center px-px" onMouseEnter={() => setOn(i)} onTouchStart={() => setOn(i)}>
            <div className={`w-full max-w-6 rounded-t bg-accent ${on === null || on === i ? "" : "opacity-50"}`} style={{ height: `${(d.visits / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden><span>{day(days[0].day)}</span><span>{day(days[days.length - 1].day)}</span></div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">Show as a table</summary>
        <div className="mt-3 max-h-72 overflow-auto">
          <table className="w-full text-left">
            <thead><tr className="text-muted">{["Day", "Visits", "Pages", "Unclear", "Bots"].map((h) => <th key={h} scope="col" className="py-1.5 pr-4 font-medium">{h}</th>)}</tr></thead>
            <tbody>{[...days].reverse().map((d) => <tr key={d.day} className="border-t border-line"><td className="py-1.5 pr-4">{day(d.day)}</td><td>{n(d.visits)}</td><td>{n(d.views)}</td><td>{n(d.unsure)}</td><td>{n(d.bots)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function List({ title, unit, rows }: { title: string; unit: string; rows: Count[] }) {
  return (
    <section className="card p-5">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left text-base font-semibold">{title}</caption>
        {rows.length > 0 && <thead><tr className="text-muted"><th scope="col" className="py-1.5 font-medium">Name</th><th scope="col" className="py-1.5 text-right font-medium">{unit}</th></tr></thead>}
        <tbody>
          {rows.length === 0 ? <tr><td className="py-3 text-muted">Nothing yet.</td></tr>
            : rows.map((x) => <tr key={x.name} className="border-t border-line"><td className="break-all py-2 pr-4">{x.name === "/" ? "Home" : x.name}</td><td className="py-2 text-right tabular-nums">{n(x.count)}</td></tr>)}
        </tbody>
      </table>
    </section>
  );
}
