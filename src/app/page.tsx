import type { Metadata } from "next";
import { jsonLd } from "@/lib/server/public-data";
import Link from "next/link";
import {
  Search, ShieldCheck, Wallet, MessageSquare, FileCheck2, Users, Briefcase, ArrowRight, Check, Plus, Mail,
} from "lucide-react";
import { CATEGORIES } from "@/lib/site";
import { FeaturedServices } from "@/components/featured-services";
import { SectionTitle } from "@/components/ui";
import { LogoMark } from "@/components/logo";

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
  { q: "How do I hire a freelancer from India?", a: "Search the services or browse a category, then order a fixed-price package. Or post your project for free and compare the proposals you receive. You only approve the payment once the work is delivered." },
  { q: "Can I pay in my own currency?", a: "Yes. Clients pay in their preferred currency at checkout, and freelancers receive their earnings in their local currency." },
];

export const metadata: Metadata = { alternates: { canonical: "/" } };

const SLOGAN = ["Connect", "Grow", "Succeed"];
const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12";

/** The hero's picture: Mylance's slogan as three points orbiting the logo. */
function Orbit() {
  const nodes = [
    { label: SLOGAN[0], pos: "left-1/2 top-0" },
    { label: SLOGAN[1], pos: "left-[6.7%] top-3/4" },
    { label: SLOGAN[2], pos: "left-[93.3%] top-3/4" },
  ];
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[34rem]">
      <div className="absolute inset-[16%] rounded-full bg-[radial-gradient(closest-side,rgba(59,130,246,0.5),rgba(29,78,216,0.12)_60%,transparent)] [animation:pulse-glow_7s_ease-in-out_infinite]" />
      <div className="absolute inset-0 rounded-full border border-white/10" />
      <div className="absolute inset-[14%] rounded-full border border-dashed border-accent/25" />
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
      <div className="absolute inset-[28%] grid place-items-center [animation:float-y_6s_ease-in-out_infinite]">
        <LogoMark className="w-full" priority />
      </div>
    </div>
  );
}

export default function Home() {
  const [lead, ...rest] = CATEGORIES.slice(0, 7);
  return (
    <>
      {/* Hero: words on the left, picture on the right */}
      <section className={`${WRAP} grid items-center gap-12 overflow-x-clip pb-4 pt-8 md:pb-8 md:pt-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] xl:gap-20`}>
        <div className="min-w-0">
          <p className="eyebrow"><span className="h-1.5 w-1.5 rounded-full bg-accent" />The freelance marketplace</p>
          <h1 className="mt-5 text-4xl font-bold leading-[1.04] tracking-tight sm:text-5xl md:text-6xl xl:text-7xl">
            Find the right talent. <span className="text-gradient">Get work done.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted xl:text-xl">
            Mylance helps businesses discover skilled professionals, hire with confidence, manage projects and pay through a transparent marketplace.
          </p>
          <form action="/explore" role="search" className="glass mt-8 flex max-w-2xl items-center gap-2 rounded-full p-1.5 pl-5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] focus-within:ring-2 focus-within:ring-accent/50">
            <Search size={18} className="shrink-0 text-muted" aria-hidden />
            <label htmlFor="hero-q" className="sr-only">Search services and freelancers</label>
            <input id="hero-q" name="q" type="search" placeholder="Search services or skills" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-fg placeholder:text-muted focus:outline-none" />
            <button type="submit" className="btn-primary shrink-0">Search</button>
          </form>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/explore" className="btn-primary">Explore Services <ArrowRight size={16} aria-hidden /></Link>
            <Link href="/projects/new" className="btn-secondary">Start a Project</Link>
          </div>
        </div>
        <div className="hidden min-w-0 px-8 sm:px-14 md:block lg:px-0">
          <Orbit />
        </div>
      </section>

      {/* Categories: one large tile and six smaller ones, across the full width */}
      <section className={`${WRAP} pt-14 md:pt-24`} aria-labelledby="cats">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle id="cats" eyebrow="Categories" title="Popular categories" body="Start from a field and narrow down to the right person." />
          <Link href="/categories" className="btn-secondary">View all categories <ArrowRight size={14} aria-hidden /></Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-4 lg:grid-rows-2 xl:grid-cols-5">
          <li className="col-span-2 lg:row-span-2">
            <Link href={`/categories/${lead.slug}`} className="group relative flex h-full min-h-40 flex-col justify-end overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-primary/45 via-[#1d4ed8]/25 to-[#0d1830] p-6 sm:min-h-72 sm:p-8 transition-transform hover:-translate-y-1">
              <span aria-hidden className="absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(141,187,255,0.5),transparent)] transition-transform duration-700 group-hover:scale-125" />
              <lead.icon size={36} className="relative text-white sm:h-11 sm:w-11" aria-hidden />
              <span className="relative mt-4 text-2xl font-bold sm:mt-5 sm:text-3xl">{lead.name}</span>
              <span className="relative mt-2 max-w-sm text-white/75">{lead.blurb}</span>
              <span className="relative mt-5 inline-flex items-center gap-1 text-sm font-semibold">Browse <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" aria-hidden /></span>
            </Link>
          </li>
          {rest.map((c, i) => (
            <li key={c.slug} className={i >= 4 ? "hidden xl:block" : undefined}>
              <Link href={`/categories/${c.slug}`} className="glass group flex h-full flex-col gap-2.5 rounded-3xl p-4 transition-transform sm:gap-3 sm:p-5 hover:-translate-y-1 hover:border-accent/50">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25 transition-colors group-hover:bg-primary/30"><c.icon size={20} aria-hidden /></span>
                <span className="font-semibold">{c.name}</span>
                <span className="hidden text-sm text-muted sm:line-clamp-2">{c.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${WRAP} pt-14 md:pt-24`} aria-labelledby="featured">
        <SectionTitle id="featured" eyebrow="Services" title="Featured services" />
        <div className="mt-8"><FeaturedServices /></div>
      </section>

      {/* How it works: title on the left, steps on the right */}
      <section className={`${WRAP} grid gap-6 pt-14 md:gap-12 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:gap-20`} aria-labelledby="how">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionTitle id="how" eyebrow="How it works" title="How Mylance works" body="From the first search to the final approval, every step happens in one place." />
          <Link href="/how-it-works" className="btn-secondary mt-6">Read the full guide <ArrowRight size={14} aria-hidden /></Link>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className={`glass group relative overflow-hidden rounded-3xl p-5 transition-[translate,border-color] duration-500 hover:-translate-y-1 sm:p-6 ${i === STEPS.length - 1 ? "border-accent/40" : ""}`}>
              <span aria-hidden className="step-number pointer-events-none absolute -right-1 -top-4 select-none text-[5.5rem] font-black leading-none sm:-right-2 sm:-top-6 sm:text-[7.5rem]">{i + 1}</span>
              <span className="relative grid h-11 w-11 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25 transition-colors duration-300 group-hover:bg-primary/25">
                <s.icon size={20} aria-hidden />
              </span>
              <h3 className="relative mt-4 text-lg font-semibold sm:mt-5"><span className="sr-only">Step {i + 1}: </span>{s.title}</h3>
              <p className="relative mt-2 text-sm leading-6 text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Two audiences, two different treatments */}
      <section className={`${WRAP} grid gap-3 pt-14 md:gap-5 md:pt-24 md:grid-cols-2`} aria-label="Benefits">
        <div className="relative overflow-hidden rounded-[2rem] border border-accent/30 bg-gradient-to-br from-primary/40 via-[#1d4ed8]/20 to-[#0d1830] p-6 sm:p-8 lg:p-10">
          <span aria-hidden className="absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(96,165,250,0.45),transparent)]" />
          <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25"><Briefcase size={22} aria-hidden /></span>
          <h2 className="relative mt-5 text-2xl font-bold lg:text-3xl">For clients</h2>
          <ul className="relative mt-4 space-y-3">
            {["Compare packages with clear prices and delivery times", "Post a project and receive proposals", "Track deliveries, revisions and approvals"].map((t) => (
              <li key={t} className="flex gap-3 text-white/85"><Check size={18} className="mt-0.5 shrink-0 text-[#bfdbfe]" aria-hidden />{t}</li>
            ))}
          </ul>
          <Link href="/signup?role=client" className="btn-primary relative mt-5 sm:mt-7">Hire talent <ArrowRight size={16} aria-hidden /></Link>
        </div>
        <div className="glass relative overflow-hidden rounded-[2rem] p-6 sm:p-8 lg:p-10">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25"><Users size={22} aria-hidden /></span>
          <h2 className="mt-5 text-2xl font-bold lg:text-3xl">For freelancers</h2>
          <ul className="mt-4 space-y-3">
            {["Publish services with Basic, Standard and Premium packages", "Bid on projects that match your skills", "Build a profile backed by verified reviews"].map((t) => (
              <li key={t} className="flex gap-3 text-muted"><Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />{t}</li>
            ))}
          </ul>
          <Link href="/signup?role=freelancer" className="btn-secondary mt-5 sm:mt-7">Start selling</Link>
        </div>
      </section>

      {/* Trust: title on the left, three points on the right */}
      <section className={`${WRAP} grid gap-6 pt-14 md:gap-10 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:gap-20`} aria-labelledby="trust">
        <SectionTitle id="trust" eyebrow="Trust" title="Trust and safety" body="Clear rules for money, reviews and privacy, the same for everyone." />
        <ul className="grid gap-5 md:grid-cols-3 md:gap-0 md:divide-x md:divide-white/10">
          {TRUST.map((t) => (
            <li key={t.title} className="flex gap-4 md:block md:px-8 md:first:pl-0 md:last:pr-0">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/35 to-primary/5 text-accent ring-1 ring-accent/30 md:h-12 md:w-12 md:rounded-2xl"><t.icon size={20} aria-hidden /></span>
              <div><h3 className="font-semibold md:mt-5 md:text-lg">{t.title}</h3>
              <p className="mt-1 text-sm leading-6 text-muted md:mt-2">{t.body}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }) }} />
      {/* FAQ: title on the left, questions on the right */}
      <section className={`${WRAP} grid gap-6 pt-14 md:gap-10 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:gap-20`} aria-labelledby="faq">
        <div>
          <SectionTitle id="faq" eyebrow="FAQ" title="Frequently asked questions" body="Can't find what you need?" />
          <Link href="/contact" className="btn-secondary mt-6"><Mail size={16} aria-hidden /> Contact us</Link>
        </div>
        <div className="grid content-start gap-3">
          {FAQ.map((f) => (
            <details key={f.q} className="glass group rounded-2xl px-5 py-4 sm:rounded-3xl sm:px-6 sm:py-5 transition-colors open:border-accent/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <Plus size={18} className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden />
              </summary>
              <p className="mt-3 text-sm leading-6 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing band: slogan on the left, actions on the right */}
      <section className={`${WRAP} pt-14 md:pt-24`} aria-labelledby="cta">
        <div className="relative overflow-hidden rounded-[2rem] border border-accent/30 px-6 py-10 sm:rounded-[2.5rem] sm:px-8 sm:py-14 md:px-14">
          <div aria-hidden className="absolute inset-y-0 left-0 w-[200%] bg-[linear-gradient(110deg,#1d4ed8,#3b82f6,#60a5fa,#2563eb,#1d4ed8,#3b82f6,#60a5fa,#2563eb,#1d4ed8)] opacity-85 [animation:band-slide_24s_linear_infinite]" />
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.25),transparent_60%)]" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-6">
              <LogoMark className="hidden h-20 sm:inline-block" />
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.25em] text-white/80">{SLOGAN.join(" · ")}</p>
                <h2 id="cta" className="mt-3 text-3xl font-bold tracking-tight text-white md:text-5xl">Your next project starts here.</h2>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/signup?role=client" className="btn rounded-full bg-white px-6 text-[#1d4ed8] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.6)] hover:-translate-y-0.5">Hire talent</Link>
              <Link href="/signup?role=freelancer" className="btn rounded-full border border-white/50 px-6 text-white hover:-translate-y-0.5 hover:bg-white/10">Become a freelancer</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
