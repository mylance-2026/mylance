"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, FolderSearch, LayoutDashboard, PackageCheck, PackagePlus, PenLine, Search, ShoppingBag, Star, Users } from "lucide-react";
import { isPublic } from "@/lib/data";
import { useDb, useSession } from "@/lib/demo/store";
import { CategoryGrid } from "./category-grid";
import { ProjectCard, StatusBadge } from "./cards";
import { FeaturedServices } from "./featured-services";
import { Loading } from "./guards";
import { BandSkeleton, PageBand } from "./page-band";
import { SearchBox, serviceSuggestions } from "./search-box";
import { SectionTitle } from "./ui";

/** The welcome page is for visitors; people who are signed in go straight to their own page. */
export function GoHomeWhenSignedIn() {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => { if (ready && user) router.replace("/home"); }, [ready, user, router]);
  return null;
}

const REVIEW_RULES = [
  { icon: PackageCheck, title: "Only after a finished order", body: "Nobody can review work that never happened." },
  { icon: Users, title: "Both sides have a say", body: "Clients rate freelancers, and freelancers rate clients." },
  { icon: Star, title: "One to five stars, in their own words", body: "So you know who you are about to work with." },
];

/** What clients and freelancers wrote about each other. Until real
 * reviews exist it says how they work, and never shows a made-up score. */
export function HomeReviews({ className }: { className?: string }) {
  const db = useDb();
  const rows = db.reviews.filter((r) => r.text.trim()).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3);
  if (rows.length === 0)
    return (
      <section className={className} aria-labelledby="reviews">
        <div className="card grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16 lg:p-14">
          <div>
            <span aria-hidden className="flex gap-1.5 text-accent">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={30} strokeWidth={1.6} />)}</span>
            <h2 id="reviews" className="mt-5 text-3xl font-bold tracking-[-0.03em] md:text-5xl">Real work, real reviews</h2>
            <p className="mt-3 text-lg text-muted">Mylance is new, so the first ratings are still to come. Yours could be one of them.</p>
          </div>
          <ul className="space-y-5">
            {REVIEW_RULES.map((r) => (
              <li key={r.title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25"><r.icon size={20} aria-hidden /></span>
                <span><strong className="block">{r.title}</strong><span className="text-muted">{r.body}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  const average = db.reviews.reduce((n, r) => n + r.rating, 0) / db.reviews.length;
  return (
    <section className={className} aria-labelledby="reviews">
      <SectionTitle id="reviews" eyebrow="Reviews" title="What people say" body={`${average.toFixed(1)} out of 5, from ${db.reviews.length} ${db.reviews.length === 1 ? "review" : "reviews"} of real orders.`} />
      <ul data-no-reveal className="swipe mt-6 grid gap-3 sm:mt-10 sm:gap-4 md:grid-cols-3">
        {rows.map((r) => (
          <li key={r.id} className="card flex flex-col gap-4 p-6">
            <span className="flex gap-1 text-accent" role="img" aria-label={`${r.rating} out of 5`}>
              {Array.from({ length: 5 }, (_, i) => <Star key={i} size={16} className={i < r.rating ? "fill-current" : "opacity-30"} aria-hidden />)}
            </span>
            <p className="line-clamp-5 leading-7">{r.text}</p>
            <p className="mt-auto text-sm text-muted">{db.users.find((u) => u.id === r.fromId)?.name ?? "Mylance member"}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Block({ id, title, link, children }: { id: string; title: string; link: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="mt-9 md:mt-16" aria-labelledby={id}>
      <div className="mb-4 flex flex-wrap items-end md:mb-5 justify-between gap-3">
        <h2 id={id} className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
        <Link href={link.href} className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">{link.label} <ArrowRight size={14} aria-hidden /></Link>
      </div>
      {children}
    </section>
  );
}

const DONE = ["completed", "cancelled", "refunded"];

/** The page people land on after signing in: search, their work in progress, projects and services. */
export function HomeFeed() {
  const { db, user } = useSession();
  const router = useRouter();
  const [q, setQ] = useState("");
  if (!db.ready || !user) return <><BandSkeleton large /><div className="mt-6"><Loading /></div></>;
  const orders = db.orders.filter((o) => (o.clientId === user.id || o.freelancerId === user.id) && !DONE.includes(o.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const projects = db.projects.filter((p) => p.status === "published" && p.ownerId !== user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
  const sells = user.isFreelancer;
  // Lists with nothing in them are left out, with the links that lead there, until they have content.
  const anyService = db.services.some(isPublic);
  const anyProject = projects.length > 0;
  const actions = [
    ...(user.isClient || !sells ? [{ href: "/projects/new", icon: PenLine, title: "Post a project", body: "Say what you need and get proposals" }, ...(anyService ? [{ href: "/explore", icon: ShoppingBag, title: "Buy a service", body: "Fixed prices, ready to order" }] : [])] : []),
    ...(sells ? [...(anyProject ? [{ href: "/projects", icon: FolderSearch, title: "Find a project", body: "Send a proposal to a client" }] : []), { href: "/dashboard/services/new", icon: PackagePlus, title: "Publish a service", body: "Set your prices and packages" }] : []),
    { href: "/dashboard", icon: LayoutDashboard, title: "My dashboard", body: "Orders, messages and wallet" },
  ];
  const projectBlock = anyProject && (
    <Block key="projects" id="open-projects" title="Open projects" link={{ href: "/projects", label: "All projects" }}>
      <ul data-no-reveal className="swipe grid gap-4 md:grid-cols-2">{projects.map((p) => <li key={p.id}><ProjectCard p={p} /></li>)}</ul>
    </Block>
  );
  const serviceBlock = anyService && <Block key="services" id="new-services" title="New services" link={{ href: "/explore", label: "All services" }}><FeaturedServices /></Block>;
  return (
    <>
      <PageBand large title={<>Hi {user.name.split(" ")[0]}, what&apos;s next?</>} subtitle="Pick up where you left off, or start something new.">
        {/* always here, also before the first service: it then answers "We don't have that yet" */}
        <form action="/explore" role="search" autoComplete="off" onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : "/explore"); }} className="search-pill mt-6 bg-surface text-fg flex max-w-2xl items-center gap-2 rounded-full p-1.5 pl-5">
          <Search size={18} className="shrink-0 text-muted" aria-hidden />
          <label htmlFor="home-q" className="sr-only">Search services and freelancers</label>
          <SearchBox id="home-q" name="q" value={q} onChange={setQ} {...serviceSuggestions(db)} ready={db.ready} onPickSkill={(s) => router.push(`/explore?q=${encodeURIComponent(s)}`)} placeholder="Search services or skills" className="w-full bg-transparent py-2.5 text-sm text-fg placeholder:text-muted focus:outline-none" />
          <button type="submit" className="btn-primary shrink-0">Search</button>
        </form>
      </PageBand>
      <ul className={`mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:mt-6 ${["", "", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4", "lg:grid-cols-5"][actions.length]}`}>
        {actions.map((a, i) => (
          <li key={a.title} className={i === actions.length - 1 && actions.length % 2 ? "col-span-2 lg:col-span-1" : undefined}>
            <Link href={a.href} className="card flex h-full flex-col p-4 transition-transform hover:-translate-y-1 sm:p-5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25"><a.icon size={19} aria-hidden /></span>
              <span className="mt-4 font-semibold">{a.title}</span>
              <span className="mt-1 text-sm text-muted">{a.body}</span>
            </Link>
          </li>
        ))}
      </ul>
      {orders.length > 0 && (
        <Block id="my-orders" title="In progress" link={{ href: "/dashboard/orders", label: "All my orders" }}>
          <ul data-no-reveal className="swipe grid gap-3 md:grid-cols-3 md:gap-4">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/dashboard/orders/${o.id}`} className="card flex h-full flex-col items-start gap-3 p-5 transition-transform hover:-translate-y-0.5">
                  <StatusBadge status={o.status} /><span className="font-semibold">{o.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Block>
      )}
      {sells ? [projectBlock, serviceBlock] : [serviceBlock, projectBlock]}
      {anyService && <Block id="home-cats" title="Categories" link={{ href: "/categories", label: "All categories" }}><CategoryGrid /></Block>}
    </>
  );
}
