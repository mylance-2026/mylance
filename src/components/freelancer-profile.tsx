"use client";

import { notFound, useRouter } from "next/navigation";
import { Globe, Languages, MapPin, Star } from "lucide-react";
import { isPublic, startConversation } from "@/lib/data";
import { useSession } from "@/lib/demo/store";
import { SkillLink, ServiceCard } from "./cards";
import { Loading } from "./guards";
import { useResult } from "./toast";
import { BandBackdrop, SharedBand } from "./page-band";
import { Orbits } from "./scene";

export function FreelancerProfile({ username }: { username: string }) {
  const { db, user } = useSession();
  const router = useRouter();
  const toast = useResult();
  if (!db.ready) return <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 py-10"><Loading /></div>;
  const f = db.users.find((u) => u.username === username);
  if (!f || f.suspended) notFound();
  const services = db.services.filter((s) => s.sellerId === f.id && isPublic(s));
  const reviews = db.reviews.filter((r) => r.toId === f.id && db.orders.find((o) => o.id === r.orderId)?.freelancerId === f.id);
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  const completed = db.orders.filter((o) => o.freelancerId === f.id && o.status === "completed").length;

  const contact = async () => {
    if (!user) return router.push(`/login?next=/freelancers/${f.username}`);
    const r = await startConversation(f.id, "Profile enquiry");
    if (toast(r)) router.push(`/dashboard/messages?c=${(r as { data: string }).data}`);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 pb-10 pt-4 sm:px-6 md:pt-6 lg:px-12">
      <SharedBand>
      <section className="page-band flex flex-col gap-6 p-6 md:flex-row md:items-center md:p-10">
        <BandBackdrop /><Orbits id="band" inner />
        {f.avatarUrl
          ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.avatarUrl} alt="" className="h-24 w-24 shrink-0 rounded-3xl object-cover ring-1 ring-fg/10" />
          : <span className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-white/20 text-3xl font-bold text-white ring-1 ring-white/30">{f.name[0]?.toUpperCase()}</span>}
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-5xl">{f.name}</h1>
          <p className="mt-1 text-muted">{f.headline || "No headline yet"}</p>
          <p className="mt-3 flex flex-wrap gap-4 text-sm text-muted">
            {f.country && <span className="inline-flex items-center gap-1"><MapPin size={14} aria-hidden />{f.country}</span>}
            {f.languages.length > 0 && <span className="inline-flex items-center gap-1"><Languages size={14} aria-hidden />{f.languages.join(", ")}</span>}
            <span className="inline-flex items-center gap-1"><Globe size={14} aria-hidden />{f.level}</span>
            {reviews.length > 0 && <span className="inline-flex items-center gap-1"><Star size={14} className="text-warning" aria-hidden />{avg.toFixed(1)} ({reviews.length})</span>}
            {completed > 0 && <span>{completed} completed order{completed === 1 ? "" : "s"}</span>}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2">
          <span className={`glossy-pill px-3 py-1 text-xs ${f.available ? "text-success" : "text-muted"}`}>{f.available ? "Available for work" : "Unavailable"}</span>
          {user?.id !== f.id && <button className="btn-primary" onClick={contact}>Contact</button>}
        </div>
      </section>
      </SharedBand>
      {(f.bio || f.skills.length > 0) && (
        <section className="card p-6">
          <h2 className="text-lg font-semibold">About</h2>
          {f.bio && <p className="mt-2 whitespace-pre-line text-muted">{f.bio}</p>}
          <ul className="mt-4 flex flex-wrap gap-2">{f.skills.map((k) => <li key={k}><SkillLink skill={k} /></li>)}</ul>
        </section>
      )}
      <section>
        <h2 className="mb-4 text-xl font-semibold">Services</h2>
        {services.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{services.map((s) => <li key={s.id}><ServiceCard s={s} seller={f} /></li>)}</ul> : <p className="text-sm text-muted">No published services.</p>}
      </section>
      <section>
        <h2 className="mb-4 text-xl font-semibold">Portfolio</h2>
        {(f.portfolio ?? []).length === 0 ? <p className="text-sm text-muted">No portfolio items yet.</p> : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(f.portfolio ?? []).map((p) => (
              <li key={p.id} className="card p-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="mb-4 h-40 w-full rounded-2xl object-cover ring-1 ring-fg/10" />}
                <h3 className="font-semibold">{p.title}</h3>
                {p.description && <p className="mt-2 text-sm text-muted">{p.description}</p>}
                {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="mt-3 inline-block break-all text-sm text-accent hover:underline">View work</a>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-2 text-xl font-semibold">Reviews</h2>
        {reviews.length === 0 ? <p className="text-sm text-muted">No verified reviews yet.</p> : (
          <ul className="space-y-3">{reviews.map((r) => <li key={r.id} className="card p-4"><p className="flex items-center gap-1 text-sm font-medium"><Star size={14} className="text-warning" aria-hidden />{r.rating}/5 <span className="text-muted">· {db.users.find((u) => u.id === r.fromId)?.name}</span></p>{r.text && <p className="mt-2 text-sm text-muted">{r.text}</p>}</li>)}</ul>
        )}
      </section>
    </div>
  );
}
