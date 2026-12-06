import Link from "next/link";
import { LocalPrice } from "./local-price";
import { Clock, Wallet } from "lucide-react";
import type { ProjectRec, ServiceRec, User } from "@/lib/demo/store";
import { label, money } from "@/lib/format";
import { FavButton } from "./fav-button";
import { CATEGORIES } from "@/lib/site";

/** An abstract cover in the site's blues, different for each service, with its category's icon. */
function Cover({ seed, category, src }: { seed: string; category: string; src?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" loading="lazy" className="mb-4 h-36 w-full rounded-2xl object-cover ring-1 ring-white/10" />;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const x1 = 15 + (h % 50), y1 = 10 + ((h >> 5) % 40), x2 = 50 + ((h >> 9) % 45), y2 = 45 + ((h >> 13) % 50), a = (h >> 3) % 360;
  const Icon = CATEGORIES.find((c) => c.slug === category)?.icon;
  return (
    <div aria-hidden className="relative mb-4 h-36 overflow-hidden rounded-2xl ring-1 ring-white/10"
      style={{ background: `radial-gradient(circle at ${x1}% ${y1}%, rgba(141,187,255,0.75), transparent 45%), radial-gradient(circle at ${x2}% ${y2}%, rgba(29,78,216,0.95), transparent 55%), conic-gradient(from ${a}deg, #0d1830, #2563eb, #0d1830, #3b82f6, #0d1830)` }}>
      {Icon && <Icon size={30} className="absolute bottom-3 left-3 text-white/85 drop-shadow" />}
    </div>
  );
}

export function ServiceCard({ s, seller }: { s: ServiceRec; seller?: User }) {
  const from = s.packages.reduce((m, p) => Math.min(m, p.priceMinor), Infinity);
  return (
    <div className="relative h-full">
      <Link href={`/services/${s.slug}`} className="card flex h-full flex-col p-5 transition-transform hover:-translate-y-0.5">
        <Cover seed={s.slug} category={s.categorySlug} src={s.coverUrl} />
        <h3 className="font-semibold">{s.title}</h3>
        {seller && <p className="mt-1 text-sm text-muted">by {seller.name}</p>}
        <p className="mt-auto pt-4 text-sm"><span className="text-muted">Starting at</span> <strong>{money(from, s.packages[0].currency)}</strong> <LocalPrice eurMinor={from} /></p>
      </Link>
      <FavButton serviceId={s.id} />
    </div>
  );
}

export function FreelancerCard({ f }: { f: User }) {
  return (
    <Link href={`/freelancers/${f.username}`} className="card flex h-full flex-col gap-3 p-5 transition-transform hover:-translate-y-0.5">
      {f.avatarUrl
        ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.avatarUrl} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-1 ring-white/10" />
        : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#8dbbff] via-primary to-[#1d4ed8] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]">{f.name[0]?.toUpperCase()}</span>}
      <div><h3 className="font-semibold">{f.name}</h3><p className="text-sm text-muted">{f.headline || "No headline yet"}</p></div>
      <ul className="flex flex-wrap gap-2">{f.skills.slice(0, 6).map((k) => <li key={k} className="glossy-pill px-3 py-1 text-xs">{k}</li>)}</ul>
    </Link>
  );
}

export function ProjectCard({ p }: { p: ProjectRec }) {
  return (
    <Link href={`/projects/${p.id}`} className="card flex h-full flex-col gap-3 p-5 transition-transform hover:-translate-y-0.5">
      <h3 className="font-semibold">{p.title}</h3>
      <p className="line-clamp-2 text-sm text-muted">{p.description}</p>
      <ul className="flex flex-wrap gap-2">{p.skills.map((k) => <li key={k} className="glossy-pill px-3 py-1 text-xs">{k}</li>)}</ul>
      <p className="mt-auto flex flex-wrap gap-4 pt-2 text-sm text-muted">
        <span className="inline-flex items-center gap-1"><Wallet size={14} aria-hidden />{money(p.minMinor, p.currency)} – {money(p.maxMinor, p.currency)} ({label(p.budgetType)})</span>
        {p.deadline && <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden />{p.deadline}</span>}
      </p>
    </Link>
  );
}

const TONE: Record<string, string> = {
  completed: "text-success", delivered: "text-accent", in_progress: "text-accent", payment_confirmed: "text-accent",
  published: "text-success", accepted: "text-success", paid: "text-success", resolved: "text-success",
  pending_payment: "text-warning", revision_requested: "text-warning", pending: "text-warning", submitted: "text-warning", open: "text-warning", shortlisted: "text-accent",
  disputed: "text-danger", rejected: "text-danger", cancelled: "text-muted", refunded: "text-muted", draft: "text-muted", withdrawn: "text-muted", paused: "text-muted", archived: "text-muted",
};
export function StatusBadge({ status }: { status: string }) {
  return <span className={`glossy-pill inline-block px-3 py-1 text-xs font-medium ${TONE[status] ?? "text-fg"}`}>{label(status)}</span>;
}
