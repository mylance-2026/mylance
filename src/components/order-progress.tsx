"use client";

import { useState } from "react";
import { postOrderUpdate } from "@/lib/data";
import type { OrderRec } from "@/lib/demo/store";
import { canPostUpdate, daysLeft, deadlineText, PERCENTS, progressOf, UPDATE_EVERY_DAYS } from "@/lib/domain/order-progress";
import { Field } from "./ui";
import { useResult } from "./toast";

export function ProgressBar({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className={`h-2.5 overflow-hidden rounded-full bg-fg/10 ${className}`}>
      <div className="h-full rounded-full bg-gradient-to-r from-(--g1) via-(--g2) to-(--g3) transition-[width] duration-500" style={{ width: `${value}%` }} />
    </div>
  );
}

/** The freelancer reports each step here; the client follows it next to the deadline. */
export function OrderProgress({ order: o, isFreelancer, freelancerName }: { order: OrderRec; isFreelancer: boolean; freelancerName: string }) {
  const toast = useResult();
  const updates = o.updates ?? [];
  const last = updates.at(-1);
  const [today] = useState(() => new Date());
  const [percent, setPercent] = useState<number | null>(null);
  const [done, setDone] = useState("");
  const [next, setNext] = useState("");
  const [sending, setSending] = useState(false);
  const working = canPostUpdate(o.status);
  if (!working && updates.length === 0) return null;

  const value = progressOf(o);
  const left = working ? daysLeft(o.deadline, today) : null;
  const send = async () => {
    if (percent === null) return;
    setSending(true);
    const sent = await toast(postOrderUpdate(o.id, percent, done, next), "Update sent to your client.");
    setSending(false);
    if (sent) { setPercent(null); setDone(""); setNext(""); }
  };

  return (
    <section className="card space-y-5 p-6" aria-labelledby="progress-title">
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="progress-title" className="font-semibold">Progress</h2>
          {left !== null && <p className={`text-sm font-medium ${left < 0 ? "text-danger" : left <= 1 ? "text-warning" : "text-muted"}`}>{deadlineText(left)} <span className="font-normal text-muted">(deadline {o.deadline})</span></p>}
        </div>
        <div className="flex items-center gap-3"><ProgressBar value={value} className="flex-1" /><strong className="text-sm tabular-nums">{value}%</strong></div>
        <p className="text-sm text-muted">
          {last ? `Last update ${new Date(last.at).toLocaleString()}. The percentage is ${isFreelancer ? "your" : `${freelancerName}'s`} own estimate.`
            : isFreelancer ? "No updates yet. Tell your client how the work is going."
            : `No updates yet. You get a notification as soon as ${freelancerName} posts one, and we remind them after ${UPDATE_EVERY_DAYS} days without news.`}
        </p>
      </div>

      {working && isFreelancer && (
        <div className="space-y-4 border-t border-line pt-5">
          <fieldset>
            <legend className="label">How far along are you?</legend>
            <div className="flex flex-wrap gap-2">{PERCENTS.map((p) => (
              <button key={p} type="button" aria-pressed={percent === p} onClick={() => setPercent(p)} className={`glossy-pill px-4 py-1.5 text-sm ${percent === p ? "font-semibold text-accent ring-2 ring-accent" : "text-muted"}`}>{p}%</button>
            ))}</div>
          </fieldset>
          <Field id="up-done" label="What have you done?"><textarea id="up-done" rows={3} maxLength={2000} value={done} onChange={(e) => setDone(e.target.value)} className="input" /></Field>
          <Field id="up-next" label="What comes next? (optional)" hint="To show a draft, add it in the Files section below."><input id="up-next" maxLength={1000} value={next} onChange={(e) => setNext(e.target.value)} className="input" /></Field>
          <button type="button" className="btn-primary" disabled={sending || percent === null || done.trim().length < 5} onClick={send}>{sending ? "Sending…" : "Send update"}</button>
          <p className="text-xs text-muted">Your client gets a notification. An update cannot be changed after you send it. When the work is finished, submit your delivery: you are paid once it is approved.</p>
        </div>
      )}

      {updates.length > 0 && (
        <ol className="space-y-3" aria-label="Progress updates, newest first">{[...updates].reverse().map((u) => (
          <li key={u.id} className="rounded-2xl border border-line p-4 text-sm">
            <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><strong className="text-sm text-accent">{u.percent}% done</strong>{new Date(u.at).toLocaleString()}</p>
            <p className="mt-2 copyable whitespace-pre-line break-words">{u.done}</p>
            {u.next && <p className="mt-2 copyable whitespace-pre-line break-words text-muted"><span className="font-medium text-fg">Next:</span> {u.next}</p>}
          </li>
        ))}</ol>
      )}
    </section>
  );
}
