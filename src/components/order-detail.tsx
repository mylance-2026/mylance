"use client";

import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useState } from "react";
import {
  answerCancellation, approveOrder, cancelOrder, declineOrder, deliverOrder, openDispute, refundOrder, releaseEarnings, requestCancellation, requestRevision, startConversation, startOrder, submitReview,
} from "@/lib/data";
import { useSession } from "@/lib/demo/store";
import { openCancellation, reviewEnds, startBy } from "@/lib/domain/deadlines";
import { label, money } from "@/lib/format";
import { Field } from "./ui";
import { Loading } from "./guards";
import { StatusBadge } from "./cards";
import { StarPicker, Stars } from "./rating";
import { OrderFiles } from "./order-files";
import { feeRate } from "@/lib/domain/fees";
import { PaymentBox } from "./payment-box";
import { useResult } from "./toast";

export function OrderDetail({ id }: { id: string }) {
  const { db, user } = useSession();
  const router = useRouter();
  const toast = useResult();
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  if (!db.ready) return <Loading />;
  const o = db.orders.find((x) => x.id === id);
  if (!o || !user || (o.clientId !== user.id && o.freelancerId !== user.id && !user.isAdmin)) notFound();

  const isClient = o.clientId === user.id;
  const isFreelancer = o.freelancerId === user.id;
  const cur = o.currency;
  const other = db.users.find((u) => u.id === (isClient ? o.freelancerId : o.clientId));
  const myReview = db.reviews.find((r) => r.orderId === o.id && r.fromId === user.id);
  const reviews = db.reviews.filter((r) => r.orderId === o.id);
  const total = o.baseMinor + o.clientFeeMinor;
  const undecided = o.status === "pending_payment" && (o.clientDiscountMinor ?? 0) > 0;
  const autoOn = reviewEnds(o, db.settings);
  const startOn = startBy(o, db.settings);
  const asked = openCancellation(o);
  const s = o.status;
  const paid = ["payment_confirmed", "in_progress", "delivered", "revision_requested"].includes(s);
  const party = isClient || isFreelancer;
  const act = (r: ReturnType<typeof approveOrder>, ok: string) => toast(r, ok);

  const message = async () => {
    if (!other) return;
    const r = await startConversation(other.id, o.title);
    if (toast(r)) router.push(`/dashboard/messages?c=${(r as { data: string }).data}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{o.title}</h1><StatusBadge status={s} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          {s === "completed" && (isClient || isFreelancer) && (
            <section className="card space-y-4 p-6">
              <h2 className="font-semibold">{isClient ? `Rate ${other?.name ?? "the freelancer"}` : `Rate your client${other ? `, ${other.name}` : ""}`}</h2>
              {myReview ? (
                <div className="space-y-2 text-sm"><Stars value={myReview.rating} />{myReview.text && <p className="whitespace-pre-line text-muted">{myReview.text}</p>}<p className="text-muted">Thank you. Your review is public{isClient && other && <> on <Link className="text-accent hover:underline" href={`/freelancers/${other.username}`}>{other.name}&apos;s profile</Link></>}.</p></div>
              ) : (
                <>
                  {isClient && <p className="text-sm text-muted">Your stars, words and name appear on their profile, so the next client knows what to expect. A review cannot be changed after you send it.</p>}
                  {isFreelancer && <p className="text-sm text-muted">Your review is public and cannot be changed after you send it.</p>}
                  <StarPicker value={rating} onChange={setRating} />
                  <Field id="rv" label="In your own words (optional)"><textarea id="rv" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className="input" /></Field>
                  <button className="btn-primary" disabled={!rating || sending} onClick={async () => { setSending(true); await act(submitReview(o.id, rating, text), "Thank you, your review is published."); setSending(false); }}>{sending ? "Sending…" : rating ? "Send review" : "Choose your stars first"}</button>
                </>
              )}
              {reviews.filter((r) => r.fromId !== user.id).map((r) => <div key={r.id} className="space-y-1 border-t border-line pt-4 text-sm"><p className="flex flex-wrap items-center gap-2">{other?.name} rated you <Stars value={r.rating} size={14} /></p>{r.text && <p className="whitespace-pre-line text-muted">{r.text}</p>}</div>)}
            </section>
          )}

          <section className="card p-6">
            <h2 className="font-semibold">Requirements</h2>
            <p className="mt-2 copyable whitespace-pre-line text-sm text-muted">{o.requirements}</p>
          </section>

          {o.terms?.description && (
            <details className="card p-6">
              <summary className="cursor-pointer font-semibold">What was agreed</summary>
              <div className="mt-3 space-y-3 text-sm text-muted">
                <p>Saved when the order was made. Nobody can change it, and it is what counts in a dispute.</p>
                {(o.terms.package || (o.terms.features ?? []).length > 0) && <div><p className="font-medium text-fg">Package</p>{o.terms.package && <p className="whitespace-pre-line">{o.terms.package}</p>}<ul className="list-disc pl-5">{(o.terms.features ?? []).map((f) => <li key={f}>{f}</li>)}</ul></div>}
                <div><p className="font-medium text-fg">{o.proposalId ? "Proposal" : "Service"}</p><p className="whitespace-pre-line">{o.terms.description}</p></div>
              </div>
            </details>
          )}

          <section className="card space-y-4 p-6">
            <h2 className="font-semibold">Actions</h2>
            {o.contested && <p className="rounded-2xl border border-line p-4 text-sm text-warning">{isClient ? "Your bank is handling a question about this payment. This order waits until that is settled." : "The client's bank is questioning this payment, so the earnings are on hold. Please pause the work until it is settled."}</p>}
            {asked && party && (
              <div className="space-y-3 rounded-2xl border border-line p-4 text-sm">
                <p className="font-semibold">{asked.by === user.id ? "You asked to cancel this order" : `${other?.name ?? "The other side"} asks to cancel this order`}</p>
                <p className="whitespace-pre-line text-muted">{asked.reason}</p>
                {asked.by === user.id ? <p className="text-muted">Waiting for {other?.name ?? "the other side"} to answer. If you cannot agree, you can open a dispute.</p> : (
                  <>
                    <p className="text-muted">If you accept, the order ends and {isClient ? "you get all your money back" : "the client gets all their money back. You are not paid for this order"}. If you refuse, the order goes on.</p>
                    <div className="flex flex-wrap gap-3">
                      <button className="btn-primary" onClick={() => confirm(isClient ? "Accept? The order ends and you are refunded in full." : "Accept? The order ends, the client is refunded in full and you are not paid for it.") && act(answerCancellation(o.id, true), "Order cancelled. The money goes back to the client.")}>Accept and refund</button>
                      <button className="btn-secondary" onClick={() => act(answerCancellation(o.id, false), "Request refused. The order goes on.")}>Refuse</button>
                    </div>
                  </>
                )}
              </div>
            )}
            {s === "pending_payment" && isClient && (
              <PaymentBox order={o} />
            )}
            {s === "pending_payment" && isFreelancer && <p className="text-sm text-warning"><strong>Not paid yet: don&apos;t start the work.</strong> We tell you here and by email as soon as the payment has arrived. Messages or screenshots that say it is paid don&apos;t count.</p>}
            {s === "payment_confirmed" && isFreelancer && <><button className="btn-primary" onClick={() => act(startOrder(o.id), "Work started.")}>Start work</button>{startOn && <p className="text-sm text-muted">Start before <strong className="text-fg">{startOn.toLocaleDateString()}</strong>, or the client is refunded.</p>}</>}
            {s === "payment_confirmed" && !isFreelancer && <p className="text-sm text-muted">Payment confirmed. Waiting for the freelancer to start.{startOn && <> If the work has not started by <strong className="text-fg">{startOn.toLocaleDateString()}</strong>, {isClient ? "you get" : "the client gets"} all the money back automatically.</>}</p>}
            {(s === "in_progress" || s === "revision_requested") && isFreelancer && (
              <div className="space-y-3">
                <Field id="notes" label="Delivery notes"><textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" /></Field>
                <p className="text-sm text-muted">{(o.files ?? []).some((f) => f.uploaderId === user.id) ? "The files you shared below are part of your delivery." : "Add your finished files in the Files section below before you submit."}</p>
                <button className="btn-primary" disabled={sending} onClick={async () => {
                  setSending(true);
                  const done = await act(deliverOrder(o.id, notes), "Delivery submitted.");
                  setSending(false);
                  if (done) setNotes("");
                }}>{sending ? "Sending…" : "Submit delivery"}</button>
              </div>
            )}
            {(s === "in_progress" || s === "revision_requested") && !isFreelancer && <p className="text-sm text-muted">The freelancer is working on this order.</p>}
            {s === "delivered" && isClient && (
              <div className="flex flex-wrap gap-3">
                <button className="btn-primary" onClick={() => act(approveOrder(o.id), "Order completed.")}>Approve delivery</button>
                <button className="btn-secondary" onClick={() => { const n = prompt(`Revision notes (${o.revisionsAllowed - o.revisionsUsed} left)`); if (n !== null) act(requestRevision(o.id, n), "Revision requested."); }}>Request revision</button>
              </div>
            )}
            {s === "delivered" && !isClient && <p className="text-sm text-muted">Waiting for the client to review the delivery.{autoOn && ` If they do not reply, it is approved automatically on ${autoOn.toLocaleDateString()}.`}</p>}
            {s === "delivered" && isClient && autoOn && <p className="text-sm text-muted">Please review it: without a reply, the delivery is approved automatically on <strong className="text-fg">{autoOn.toLocaleDateString()}</strong>.</p>}
            <div className="flex flex-wrap gap-3">
              {s === "pending_payment" && (isClient || user.isAdmin) && <button className="btn-secondary" onClick={() => confirm("Cancel this order?") && act(cancelOrder(o.id), "Order cancelled.")}>Cancel order</button>}
              {(s === "pending_payment" || s === "payment_confirmed") && isFreelancer && (
                <button className="btn-secondary" onClick={() => { const r = prompt(s === "payment_confirmed" ? "Why can't you take this order? The client sees your answer and is refunded in full." : "Why can't you take this order? The client sees your answer."); if (r !== null) act(declineOrder(o.id, r), "Order declined."); }}>Decline order</button>
              )}
              {paid && party && !(s === "payment_confirmed" && isFreelancer) && (
                <button className="btn-secondary" onClick={() => { const r = prompt("Why are you opening a dispute?"); if (r !== null) act(openDispute(o.id, r), "Dispute opened. The Mylance team will review it."); }}>Open dispute</button>
              )}
              {paid && party && !asked && !(s === "payment_confirmed" && isFreelancer) && (
                <button className="btn-secondary" onClick={() => { const r = prompt("Why do you want to cancel? The other side can accept, and then the client is refunded in full."); if (r !== null) act(requestCancellation(o.id, r), "Cancellation request sent."); }}>Request cancellation</button>
              )}
              {user.isAdmin && !party && (paid || s === "disputed") && <button className="btn-secondary text-danger" onClick={() => { const r = prompt("Refund the client in full and end this order? Both sides see your reason."); if (r !== null) act(refundOrder(o.id, r), "Order refunded. The money goes back to the client."); }}>Refund the client</button>}
              {user.isAdmin && o.contested && <button className="btn-secondary" onClick={() => confirm("Let the freelancer withdraw these earnings?") && act(releaseEarnings(o.id), "Earnings released.")}>Release earnings</button>}
              {other && <button className="btn-secondary" onClick={message}>Message {other.name}</button>}
            </div>
            {s === "disputed" && <p className="text-sm text-warning">This order is in dispute. An administrator will review it.</p>}
            {s === "refunded" && isClient && <p className="text-sm text-muted">Your money is on its way back to the card or account you paid with. Banks usually need 5 to 10 days.</p>}
          </section>

          <OrderFiles order={o} userId={user.id} otherName={other?.name ?? "the other side"} />

          {o.deliveries.length > 0 && (
            <section className="card p-6">
              <h2 className="font-semibold">Deliveries</h2>
              <ul className="mt-3 space-y-3">{o.deliveries.map((d, i) => <li key={d.id} className="rounded-2xl border border-line p-4 text-sm"><p className="text-xs text-muted">Delivery {i + 1} · {new Date(d.at).toLocaleString()}</p><p className="mt-1 copyable whitespace-pre-line">{d.notes}</p></li>)}</ul>
            </section>
          )}

          <section className="card p-6">
            <h2 className="font-semibold">Activity</h2>
            <ol className="mt-4 space-y-4 border-l border-line pl-5">
              {o.events.map((e, i) => (
                <li key={i} className="relative"><span aria-hidden className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]" /><p className="text-sm">{e.text}</p><p className="text-xs text-muted">{new Date(e.at).toLocaleString()}</p></li>
              ))}
            </ol>
          </section>
        </div>
        <aside className="card h-fit p-6">
          <h2 className="font-semibold">Summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">{isClient ? "Freelancer" : "Client"}</dt><dd>{other?.name}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Status</dt><dd>{label(s)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Deadline</dt><dd>{o.deadline}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Revisions</dt><dd>{o.revisionsUsed}/{o.revisionsAllowed}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Price</dt><dd>{money(o.baseMinor, cur)}</dd></div>
            {/* Until the client has chosen how to pay, the payment box shows the two possible totals. */}
            {!isFreelancer && !undecided && <div className="flex justify-between"><dt className="text-muted">Client fee ({feeRate(o.baseMinor, o.clientFeeMinor, o.clientFeeBps - (o.discountApplied ? o.clientDiscountBps ?? 0 : 0))})</dt><dd>{money(o.clientFeeMinor, cur)}</dd></div>}
            {!isFreelancer && !undecided && <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>Client total</dt><dd>{money(total, cur)}</dd></div>}
            {!isClient && <div className="flex justify-between"><dt className="text-muted">Your fee ({o.freelancerFeeBps / 100}%)</dt><dd>−{money(o.freelancerFeeMinor, cur)}</dd></div>}
            {!isClient && <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>You receive</dt><dd>{money(o.baseMinor - o.freelancerFeeMinor, cur)}</dd></div>}
          </dl>
          <Link href="/dashboard/orders" className="mt-4 block text-sm text-accent hover:underline">Back to orders</Link>
        </aside>
      </div>
    </div>
  );
}
