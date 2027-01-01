"use client";

import Link from "next/link";
import { resolveFlag, resolveReport, setSuspended } from "@/lib/data";
import { useSession } from "@/lib/demo/store";
import { useResult } from "./toast";

const KIND: Record<string, string> = {
  contact: "Shared contact details before a paid order", payment_details: "Shared payment details", card: "Sent a card number", phishing: "Link that imitates Mylance",
  fake_staff: "Pretends to be Mylance", pay_outside: "Talks about paying outside Mylance", move_chat: "Wants to move to another app", code_request: "Asks for a code or card",
  advance_fee: "Asks for a fee or deposit first", mass_message: "Same message to many people", paused: "Messages paused for a day", card_testing: "Tried too many cards",
  large_first_order: "Big order from a new account", repeat_reviews: "Many 5-star reviews from the same client", banned_return: "Suspended person came back", shared_payout: "Same payout details as another account", throwaway_email: "Throwaway email address",
};
/** The signs that are rarely innocent, and so count more. */
const SERIOUS = new Set(["phishing", "fake_staff", "card_testing", "paused", "banned_return", "mass_message", "code_request", "advance_fee", "payment_details", "shared_payout"]);

/** People with open reports or warning signs, the most worrying first. */
export function AdminSafety() {
  const { db, user } = useSession();
  const toast = useResult();
  const flags = db.flags.filter((f) => f.status === "open");
  const reports = db.reports.filter((r) => r.status === "open" && r.userId);
  const people = [...new Set([...flags.map((f) => f.userId), ...reports.map((r) => r.userId!)])].map((id) => {
    const mine = flags.filter((f) => f.userId === id), about = reports.filter((r) => r.userId === id);
    return { id, mine, about, score: about.length * 4 + mine.reduce((n, f) => n + (SERIOUS.has(f.kind) ? 3 : 1), 0) };
  }).sort((a, b) => b.score - a.score);
  const who = (id?: string) => db.users.find((u) => u.id === id)?.name ?? "someone";

  return (
    <>
      <h1 className="mb-2 page-title">Safety</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted">People who were reported, or whose behaviour looks like a scam. A sign is not proof: read it before you suspend anyone. A suspended person disappears from the site, cannot sell, write or be paid, and cannot sign up again with the same mailbox.</p>
      {people.length === 0 && <p className="card p-10 text-center text-sm text-muted">Nothing suspicious right now.</p>}
      <ul className="space-y-4">
        {people.map((p) => {
          const u = db.users.find((x) => x.id === p.id);
          const clear = async () => {
            for (const r of p.about) if (!(await toast(resolveReport(r.id)))) return;
            for (const f of p.mine) if (!(await toast(resolveFlag(f.id)))) return;
            toast({ ok: true, data: undefined }, "Marked as checked.");
          };
          return (
            <li key={p.id} className="card space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{u?.name ?? "Deleted account"} {u && <span className="font-normal text-muted">@{u.username}</span>}</h2>
                  {u && <p className="text-xs text-muted">{u.email && `${u.email} · `}Joined {new Date(u.createdAt).toLocaleDateString()}{u.suspended && <strong className="text-danger"> · Suspended</strong>}</p>}
                </div>
                <div className="flex gap-2">
                  <button className="btn-secondary px-3 py-1.5" onClick={clear}>It&apos;s fine</button>
                  {u && u.id !== user?.id && <button className={`btn-secondary px-3 py-1.5 ${u.suspended ? "" : "text-danger"}`} onClick={() => (u.suspended || confirm(`Suspend ${u.name}?`)) && toast(setSuspended(u.id, !u.suspended), u.suspended ? "Account restored." : "Account suspended.")}>{u.suspended ? "Restore" : "Suspend"}</button>}
                </div>
              </div>
              {p.about.map((r) => (
                <div key={r.id} className="rounded-2xl border border-line p-4 text-sm">
                  <p><strong>Reported by {who(r.reporterId)}:</strong> {r.reason}</p>
                  {r.projectId && <p className="mt-1"><Link className="text-accent hover:underline" href={`/projects/${r.projectId}`}>See the project</Link></p>}
                  {r.evidence && r.evidence.length > 0 && (
                    <details className="mt-2"><summary className="cursor-pointer text-accent">Read their last messages</summary>
                      <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto">{r.evidence.map((m, i) => <li key={i}><span className="text-xs text-muted">{m.mine ? who(r.reporterId) : u?.name}, {new Date(m.at).toLocaleString()}</span><p className="whitespace-pre-wrap break-words">{m.text}</p></li>)}</ul></details>
                  )}
                </div>
              ))}
              {p.mine.length > 0 && (
                <ul className="space-y-3 text-sm">{p.mine.slice(0, 15).map((f) => (
                  <li key={f.id}>
                    <p><strong>{KIND[f.kind] ?? f.kind}</strong> <span className="text-xs text-muted">{new Date(f.at).toLocaleString()}{f.otherId && ` · with ${who(f.otherId)}`} · {f.blocked ? "refused, nobody received it" : "went through"}</span></p>
                    {f.excerpt && <p className="whitespace-pre-wrap break-words text-muted">{f.excerpt}</p>}
                    {f.href && <Link className="text-accent hover:underline" href={f.href}>Open</Link>}
                  </li>
                ))}{p.mine.length > 15 && <li className="text-muted">And {p.mine.length - 15} more.</li>}</ul>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
