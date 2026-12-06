import Link from "next/link";
import {
  Search, ShieldCheck, Wallet, MessageSquare, FileCheck2, Users, Briefcase, ArrowRight, Check, Plus,
} from "lucide-react";
import { CATEGORIES } from "@/lib/site";
import { FeaturedServices } from "@/components/featured-services";
import { SectionTitle } from "@/components/ui";

const STEPS = [
  { icon: Search, title: "Find talent or post a brief", body: "Browse fixed-price services, or publish a project with your budget and deadline." },
  { icon: FileCheck2, title: "Agree on scope and price", body: "Pick a package, or review proposals and choose the freelancer who fits." },
  { icon: MessageSquare, title: "Collaborate in one place", body: "Chat, share files and track delivery and revisions on every order." },
  { icon: Wallet, title: "Approve and pay", body: "Review the delivery, request changes if needed, and complete the order when you are satisfied." },
];

const TRUST = [
  { icon: ShieldCheck, title: "Transparent fees", body: "Fees are shown before you commit and frozen on each order, so they never change after the fact." },
  { icon: Users, title: "Verified reviews only", body: "Only participants in a completed order can leave a review." },
  { icon: MessageSquare, title: "Private by default", body: "Order files and messages are visible only to the people involved." },
];

const FAQ = [
  { q: "How does Mylance work?", a: "Clients either buy a fixed-price service or publish a project and choose from freelancer proposals. Work is delivered, reviewed and approved inside an order." },
  { q: "What does it cost?", a: "Joining is free. A service fee applies to each order. See the pricing page for how it is calculated." },
  { q: "Can I be both a client and a freelancer?", a: "Yes. One account can hire and sell." },
  { q: "How are disputes handled?", a: "Either party can open a dispute on an order, and the Mylance team reviews it." },
];

const SLOGAN = ["Connect", "Grow", "Succeed"];

/** The hero's picture: Mylance's slogan as three points orbiting the brand mark. */
function Orbit() {
  const nodes = [
    { label: SLOGAN[0], pos: "left-1/2 top-0" },
    { label: SLOGAN[1], pos: "left-[6.7%] top-3/4" },
    { label: SLOGAN[2], pos: "left-[93.3%] top-3/4" },
  ];
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[26rem]">
      <div className="absolute inset-[18%] rounded-full bg-[radial-gradient(closest-side,rgba(59,130,246,0.55),rgba(29,78,216,0.15)_60%,transparent)] [animation:pulse-glow_7s_ease-in-out_infinite]" />
      <div className="absolute inset-0 rounded-full border border-white/10" />
      <div className="absolute inset-[14%] rounded-full border border-dashed border-accent/25 [animation:orbit-rev_70s_linear_infinite]" />
      <div className="absolute inset-[30%] rounded-full border border-white/10" />
      <div className="absolute inset-[4%] [animation:orbit_48s_linear_infinite]">
        {nodes.map((n) => (
          <div key={n.label} className={`absolute ${n.pos} -translate-x-1/2 -translate-y-1/2`}>
            <div className="[animation:orbit-rev_48s_linear_infinite]">
              <span className="glass flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold shadow-[0_10px_30px_-10px_rgba(59,130,246,0.9)]">
                <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_12px_rgba(96,165,250,1)]" />
                {n.label}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-[38%] grid place-items-center rounded-[28%] bg-gradient-to-br from-[#8dbbff] via-primary to-[#1d4ed8] text-5xl font-black text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.6),0_30px_60px_-20px_rgba(59,130,246,0.9)] [animation:float-y_6s_ease-in-out_infinite] notranslate" translate="no">
        M
      </div>
    </div>
  );
}

export default function Home() {
  const [lead, ...rest] = CATEGORIES.slice(0, 5);
  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-8 pt-14 md:pt-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="min-w-0">
          <p className="eyebrow"><span className="h-1.5 w-1.5 rounded-full bg-accent" />The freelance marketplace</p>
          <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
            Find the right talent. <span className="text-gradient">Get work done.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted">
            Mylance helps businesses discover skilled professionals, hire with confidence, manage projects and pay through a transparent marketplace.
          </p>
          <form action="/explore" role="search" className="glass mt-8 flex max-w-xl items-center gap-2 rounded-full p-1.5 pl-5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] focus-within:ring-2 focus-within:ring-accent/50">
            <Search size={18} className="shrink-0 text-muted" aria-hidden />
            <label htmlFor="hero-q" className="sr-only">Search services and freelancers</label>
            <input id="hero-q" name="q" type="search" placeholder="Search services, skills or freelancers" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-fg placeholder:text-muted focus:outline-none" />
            <button type="submit" className="btn-primary shrink-0">Search</button>
          </form>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/explore" className="btn-primary">Explore Services <ArrowRight size={16} aria-hidden /></Link>
            <Link href="/projects/new" className="btn-secondary">Start a Project</Link>
          </div>
        </div>
        <div className="min-w-0 px-6 sm:px-10 lg:px-0">
          <Orbit />
        </div>
      </section>

      {/* Categories: one large tile, four small */}
      <section className="mx-auto max-w-6xl px-4 pt-24" aria-labelledby="cats">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle id="cats" eyebrow="Categories" title="Popular categories" />
          <Link href="/categories" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">View all <ArrowRight size={14} aria-hidden /></Link>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2">
          <li className="sm:col-span-2 lg:row-span-2">
            <Link href={`/categories/${lead.slug}`} className="group relative flex h-full min-h-64 flex-col justify-end overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-primary/45 via-[#1d4ed8]/25 to-transparent p-7 transition-transform hover:-translate-y-1">
              <span aria-hidden className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgba(141,187,255,0.55),transparent)] transition-transform duration-700 group-hover:scale-125" />
              <lead.icon size={40} className="relative text-white" aria-hidden />
              <span className="relative mt-5 text-2xl font-bold">{lead.name}</span>
              <span className="relative mt-2 max-w-sm text-white/75">{lead.blurb}</span>
              <span className="relative mt-5 inline-flex items-center gap-1 text-sm font-semibold">Browse <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" aria-hidden /></span>
            </Link>
          </li>
          {rest.map((c) => (
            <li key={c.slug}>
              <Link href={`/categories/${c.slug}`} className="glass group flex h-full flex-col gap-3 rounded-3xl p-5 transition-all hover:-translate-y-1 hover:border-accent/50 hover:shadow-[0_20px_40px_-20px_rgba(59,130,246,0.8)]">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25 transition-colors group-hover:bg-primary/30"><c.icon size={20} aria-hidden /></span>
                <span className="font-semibold">{c.name}</span>
                <span className="line-clamp-2 text-sm text-muted">{c.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-24" aria-labelledby="featured">
        <SectionTitle id="featured" eyebrow="Services" title="Featured services" />
        <div className="mt-8"><FeaturedServices /></div>
      </section>

      {/* How it works: numbered steps on a line */}
      <section className="mx-auto max-w-6xl px-4 pt-24" aria-labelledby="how">
        <SectionTitle id="how" eyebrow="How it works" title="How Mylance works" center />
        <ol className="relative mt-12 grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-7 hidden h-px bg-gradient-to-r from-accent/10 via-accent/60 to-accent/10 lg:block" />
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative flex flex-col items-center text-center">
              <span className="relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#8dbbff] via-primary to-[#1d4ed8] text-lg font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_0_0_6px_rgba(9,13,24,1),0_12px_30px_-8px_rgba(59,130,246,0.9)]">
                {i + 1}
              </span>
              <s.icon size={20} className="mt-5 text-accent" aria-hidden />
              <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 max-w-xs text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Two audiences, two different treatments */}
      <section className="mx-auto grid max-w-6xl gap-5 px-4 pt-24 md:grid-cols-2" aria-label="Benefits">
        <div className="relative overflow-hidden rounded-[2rem] border border-accent/30 bg-gradient-to-br from-primary/40 via-[#1d4ed8]/20 to-transparent p-8">
          <span aria-hidden className="absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(96,165,250,0.45),transparent)]" />
          <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25"><Briefcase size={22} aria-hidden /></span>
          <h2 className="relative mt-5 text-2xl font-bold">For clients</h2>
          <ul className="relative mt-4 space-y-3">
            {["Compare packages with clear prices and delivery times", "Post a project and receive proposals", "Track deliveries, revisions and approvals"].map((t) => (
              <li key={t} className="flex gap-3 text-white/85"><Check size={18} className="mt-0.5 shrink-0 text-[#bfdbfe]" aria-hidden />{t}</li>
            ))}
          </ul>
          <Link href="/signup?role=client" className="btn-primary relative mt-7">Hire talent <ArrowRight size={16} aria-hidden /></Link>
        </div>
        <div className="glass relative overflow-hidden rounded-[2rem] p-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25"><Users size={22} aria-hidden /></span>
          <h2 className="mt-5 text-2xl font-bold">For freelancers</h2>
          <ul className="mt-4 space-y-3">
            {["Publish services with Basic, Standard and Premium packages", "Bid on projects that match your skills", "Build a profile backed by verified reviews"].map((t) => (
              <li key={t} className="flex gap-3 text-muted"><Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />{t}</li>
            ))}
          </ul>
          <Link href="/signup?role=freelancer" className="btn-secondary mt-7">Start selling</Link>
        </div>
      </section>

      {/* Trust: open columns, no boxes */}
      <section className="mx-auto max-w-6xl px-4 pt-24" aria-labelledby="trust">
        <SectionTitle id="trust" eyebrow="Trust" title="Trust and safety" />
        <ul className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-white/10">
          {TRUST.map((t) => (
            <li key={t.title} className="md:px-8 md:first:pl-0 md:last:pr-0">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-primary/35 to-primary/5 text-accent ring-1 ring-accent/30"><t.icon size={22} aria-hidden /></span>
              <h3 className="mt-5 text-lg font-semibold">{t.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{t.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-3xl px-4 pt-24" aria-labelledby="faq">
        <SectionTitle id="faq" eyebrow="FAQ" title="Frequently asked questions" center />
        <div className="mt-10 space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="glass group rounded-3xl px-6 py-5 transition-colors open:border-accent/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <Plus size={18} className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden />
              </summary>
              <p className="mt-3 text-sm leading-6 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing band with the slogan */}
      <section className="mx-auto max-w-6xl px-4 pt-24" aria-labelledby="cta">
        <div className="relative overflow-hidden rounded-[2.5rem] border border-accent/30 px-6 py-16 text-center md:px-12">
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(120deg,#1d4ed8,#3b82f6,#60a5fa,#2563eb,#1d4ed8)] bg-[length:300%_100%] opacity-80 [animation:sheen_14s_ease-in-out_infinite_alternate]" />
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.25),transparent_60%)]" />
          <p className="relative text-sm font-semibold uppercase tracking-[0.25em] text-white/80">{SLOGAN.join(" · ")}</p>
          <h2 id="cta" className="relative mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight text-white md:text-5xl">Your next project starts here.</h2>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup?role=client" className="btn rounded-full bg-white px-6 text-[#1d4ed8] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.6)] hover:-translate-y-0.5">Hire talent</Link>
            <Link href="/signup?role=freelancer" className="btn rounded-full border border-white/50 px-6 text-white hover:-translate-y-0.5 hover:bg-white/10">Become a freelancer</Link>
          </div>
        </div>
      </section>
    </>
  );
}
