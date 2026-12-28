"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Mail, PartyPopper } from "lucide-react";
import { deleteAccount, logOut, setNews } from "@/lib/auth";
import { useSession } from "@/lib/demo/store";
import { EARLY_HOME, INSTAGRAM } from "@/lib/opening";
import { Loading } from "./guards";
import { InstagramLink } from "./instagram";
import { useResult } from "./toast";

const JOIN = { client: "Join as a client", freelancer: "Join as a freelancer" } as const;

/** Homepage button before the opening: create an account, or go to the one you have. */
export function JoinEarly({ className, role }: { className: string; role?: string }) {
  const { user } = useSession();
  const text = user ? "Go to my account" : role ? JOIN[role as keyof typeof JOIN] : "Create your account";
  return <Link href={user ? EARLY_HOME : role ? `/signup?role=${role}` : "/signup"} className={className}>{text} <ArrowRight size={16} aria-hidden /></Link>;
}

/** The person's own yes or no to news, changeable at any time. */
export function NewsChoice() {
  const { user } = useSession();
  const toast = useResult();
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const change = async (on: boolean) => {
    setBusy(true);
    await toast(setNews(on), on ? "You will get Mylance news." : "You will not get any more news.");
    setBusy(false);
  };
  return (
    <>
      <h2 className="flex items-center gap-2 font-semibold"><Mail size={18} className="text-accent" aria-hidden /> News by email</h2>
      <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" checked={user.news === true} disabled={busy} onChange={(e) => void change(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
        <span>Send me Mylance news by email. <span className="text-muted">Optional, and I can stop at any time.</span></span>
      </label>
    </>
  );
}

const READY = {
  client: { title: "While you wait, prepare your first project", points: ["Write down what you need, in a few simple sentences", "Think of a budget and a date", "Collect examples of work you like"] },
  freelancer: { title: "While you wait, prepare your services", points: ["Choose the one or two services you do best", "Decide your prices and delivery times", "Pick your best work to show on your profile"] },
};

/** What an account sees before the opening: its place is saved, and nothing else is open yet. */
export function EarlyHome() {
  const { user, ready } = useSession();
  const router = useRouter();
  const toast = useResult();
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const away = !ready ? null : !user ? (leaving ? "/" : "/login") : user.isAdmin ? "/home" : null;
  useEffect(() => { if (away) router.replace(away); }, [away, router]);
  if (!ready || !user || user.isAdmin) return <div className="mx-auto max-w-5xl px-4 py-16"><Loading /></div>;

  const out = async () => { setLeaving(true); setBusy(true); await toast(logOut(), "Logged out."); setBusy(false); };
  const remove = async () => {
    if (!confirm("Delete your account? This cannot be undone.")) return;
    setLeaving(true); setBusy(true); await toast(deleteAccount(), "Account deleted."); setBusy(false);
  };
  const lists = [user.isClient && READY.client, user.isFreelancer && READY.freelancer].filter((x) => !!x);

  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-6 md:pt-8">
      <section aria-labelledby="in" className="relative isolate overflow-hidden rounded-4xl bg-gradient-to-br from-primary to-deep px-6 py-10 text-white sm:px-10 md:py-14">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.25),transparent_60%)]" />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25"><PartyPopper size={22} aria-hidden /></span>
        <h1 id="in" className="mt-5 break-words text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">You&apos;re in, {user.name}.</h1>
        <p className="mt-4 max-w-xl text-lg text-white/85">Your account is ready and your place is saved. Mylance is not open yet: on the day we open, log in with the same email and password.</p>
        <p className="mt-4 break-all text-sm text-white/85">{user.email}</p>
      </section>

      <div className={`mt-4 grid gap-4 ${lists.length > 1 ? "md:grid-cols-2" : ""}`}>
        {lists.map((l) => (
          <section key={l.title} className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold">{l.title}</h2>
            <ul className="mt-4 space-y-3 text-muted">{l.points.map((t) => <li key={t} className="flex gap-3"><Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />{t}</li>)}</ul>
          </section>
        ))}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <section className="card p-6"><NewsChoice /></section>
        <section className="card flex flex-col items-start gap-4 p-6">
          <p className="text-sm text-muted">We also announce the opening day on Instagram, {INSTAGRAM.handle}.</p>
          <InstagramLink className="btn-secondary mt-auto" />
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={out} disabled={busy} className="btn-secondary">Log out</button>
        <button type="button" onClick={remove} disabled={busy} className="btn-secondary text-danger">Delete my account</button>
      </div>
    </div>
  );
}
