"use client";

import { useState, useSyncExternalStore } from "react";
import type { Db, OrderRec, User } from "@/lib/demo/store";
import type { OrderStatus } from "@/lib/types";
import { WalletView } from "@/components/wallet/wallet-view";
import { Choice } from "@/components/wallet/parts";

const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const person = (id: string, name: string, isFreelancer: boolean, isClient: boolean) => ({ id, name, username: id, isFreelancer, isClient, country: isFreelancer ? "IN" : "FR" }) as User;

function build(): Db {
  const users = [person("me", "Example freelancer", true, false), person("buyer", "Example client", false, true), person("c2", "Second client", false, true), person("c3", "Third client", false, true), person("f2", "Second freelancer", true, false)];
  const orders: OrderRec[] = [];
  const payments: Db["payments"] = [];
  const add = (title: string, clientId: string, freelancerId: string, base: number, status: OrderStatus, days: number, due = "") => {
    const id = `ex-${orders.length}`, fee = Math.round(base * 0.05);
    const closed = ["completed", "refunded"].includes(status);
    orders.push({ id, clientId, freelancerId, title, status, currency: "EUR", baseMinor: base, clientFeeBps: 500, freelancerFeeBps: 500, clientFeeMinor: fee, freelancerFeeMinor: fee, requirements: "", deadline: due, revisionsAllowed: 2, revisionsUsed: 0, deliveries: [], events: [], createdAt: ago(days + 6), closedAt: closed ? ago(days) : null });
    if (status !== "pending_payment") payments.push({ id: `p-${id}`, orderId: id, ref: "", status: status === "refunded" ? "refunded" : "succeeded", amountMinor: base + fee, currency: "EUR", at: ago(days + 5) });
  };
  const jobs: [string, number, number][] = [["Logo and brand colours", 18000, 338], ["Landing page design", 32000, 301], ["Product photo editing", 9000, 274], ["Online shop setup", 54000, 240], ["Monthly blog posts", 15000, 214], ["Mobile app screens", 61000, 171], ["Newsletter template", 12000, 146], ["Website translation", 22000, 118], ["Speed improvements", 26000, 83], ["Booking page", 38000, 64], ["Social media pack", 14000, 47], ["Portfolio website", 42000, 27], ["Presentation design", 16500, 19], ["Bug fixes", 8000, 12], ["Online shop banners", 12500, 6], ["Contact form", 6000, 2]];
  jobs.forEach(([t, b, d], i) => add(t, ["buyer", "c2", "c3"][i % 3], "me", b, "completed", d));
  add("Restaurant website", "c2", "me", 48000, "in_progress", 3, ago(-9).slice(0, 10));
  add("Icon set", "buyer", "me", 11000, "delivered", 4, ago(-2).slice(0, 10));
  add("Shop redesign", "c3", "me", 72000, "payment_confirmed", 0, ago(-21).slice(0, 10));
  add("Business cards", "buyer", "me", 5000, "pending_payment", 0, ago(-7).slice(0, 10));
  add("Video intro", "buyer", "f2", 20000, "in_progress", 1, ago(-5).slice(0, 10));
  add("Voice over", "buyer", "f2", 7000, "refunded", 35);
  const payout = (id: string, eur: number, d: number, status: "paid" | "pending" | "rejected"): Db["payouts"][number] => {
    const fee = Math.round(eur * 0.007) + 60, rate = 104.2 + (d % 5) * 0.3;
    return { id, userId: "me", amountMinor: eur, currency: "EUR", status, at: ago(d), ...(status === "paid" ? { feeMinor: fee, payoutCurrency: "INR", payoutAmountMinor: Math.round((eur - fee) * rate), provider: "Wise", paidAt: ago(d - 1) } : {}) };
  };
  return {
    ready: true, sessionUserId: "me", users, services: [], projects: [], proposals: [], orders, payments, convs: [], notifs: [], reviews: [], favs: [], resets: [],
    payouts: [payout("a", 40000, 290, "paid"), payout("b", 50000, 205, "paid"), payout("c", 65000, 140, "paid"), payout("d", 45000, 75, "paid"), payout("e", 40000, 22, "paid"), payout("g", 12000, 9, "rejected"), payout("f", 15000, 1, "pending")],
    disputes: [], reports: [], audit: [], contacts: [], settings: { clientFeeBps: 500, freelancerFeeBps: 500, requireModeration: false },
  };
}

const never = () => () => {};
export function Example() {
  const client = useSyncExternalStore(never, () => true, () => false);
  return client ? <Filled /> : null;
}
function Filled() {
  const [full] = useState(build);
  const [who, setWho] = useState<"me" | "buyer" | "new">("me");
  const [note, setNote] = useState(false);
  const empty: Db = { ...full, orders: [], payments: [], payouts: [] };
  const db = who === "new" ? empty : full;
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6" onSubmitCapture={(e) => { e.preventDefault(); e.stopPropagation(); setNote(true); }} onClickCapture={(e) => { if ((e.target as HTMLElement).closest('a[href^="/dashboard/orders/ex-"]')) { e.preventDefault(); e.stopPropagation(); setNote(true); } }}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-elevated p-3">
        <p className="px-2 text-sm"><strong>Example with made-up figures.</strong> {note ? "Payouts and order links are switched off here." : "See the wallet as:"}</p>
        <Choice label="See the wallet as" options={[["me", "Freelancer"], ["buyer", "Client"], ["new", "New freelancer"]] as const} value={who} onChange={setWho} />
      </div>
      <WalletView key={who} db={db} user={full.users.find((u) => u.id === (who === "new" ? "me" : who))!} />
    </div>
  );
}
