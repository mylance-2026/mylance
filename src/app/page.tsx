import type { Metadata } from "next";
import Link from "next/link";
import {
  Search, Wallet, MessageSquare, FileCheck2, ArrowRight, Briefcase, Check, Users,
} from "lucide-react";
import { CATEGORIES } from "@/lib/site";
import { GoHomeWhenSignedIn, HomeReviews } from "@/components/home-feed";
import { SectionTitle } from "@/components/ui";
import { LogoMark } from "@/components/logo";
import { HeroOrbit } from "@/components/scene";

const STEPS = [
  { icon: Search, title: "Find talent or post a brief", body: "Browse fixed-price services, or publish a project with your budget and deadline." },
  { icon: FileCheck2, title: "Agree on scope and price", body: "Pick a package, or review proposals and choose the freelancer who fits." },
  { icon: MessageSquare, title: "Collaborate in one place", body: "Chat, share files and track delivery and revisions on every order." },
  { icon: Wallet, title: "Approve and pay", body: "Review the delivery, request changes if needed, and complete the order when you are satisfied." },
];

const WAYS = [
  { role: "client", icon: Briefcase, strong: true, title: "I need work done", action: "Hire talent", points: ["Compare packages with clear prices and delivery times", "Or post a project and receive proposals", "Chat, files, revisions and approval in one place"] },
  { role: "freelancer", icon: Users, strong: false, title: "I offer my skills", action: "Become a freelancer", points: ["Publish services with your own prices", "Send proposals on projects that match your skills", "Build a profile with reviews from real orders"] },
];

export const metadata: Metadata = { alternates: { canonical: "/" } };

const SLOGAN = ["Connect", "Grow", "Succeed"];
const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12";

export default function Home() {
  return (
    <>
      <GoHomeWhenSignedIn />
      {/* Hero: words on the left, picture on the right */}
      <div className="overflow-x-clip">
      <section className={`${WRAP} grid items-center gap-12 pb-4 pt-8 md:pb-8 md:pt-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] xl:gap-20`}>
        <div className="min-w-0">
          <h1 className="text-4xl font-bold leading-[1.04] tracking-tight sm:text-5xl md:text-6xl xl:text-7xl">
            Find the right talent. <span className="flow-text">Get work done.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted xl:text-xl">
            Mylance helps businesses discover skilled professionals, hire with confidence, manage projects and pay through a transparent marketplace.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup?role=client" className="btn-primary h-12 px-6">I want to hire <ArrowRight size={16} aria-hidden /></Link>
            <Link href="/signup?role=freelancer" className="btn-secondary h-12 px-6">I want to work</Link>
          </div>
          <p className="mt-5 text-sm text-muted">
            Joining is free. Already have an account? <Link href="/login" className="font-semibold text-accent underline-offset-4 hover:underline">Log in</Link>
          </p>
        </div>
        <div className="min-w-0 px-6 py-6 sm:px-14 lg:px-0 lg:py-0">
          <HeroOrbit />
        </div>
      </section>
      </div>

      {/* The two ways in */}
      <section className={`${WRAP} pt-14 md:pt-24`} aria-labelledby="ways">
        <SectionTitle id="ways" eyebrow="Start here" title="What brings you to Mylance?" />
        <div className="mt-6 grid gap-3 sm:mt-10 md:grid-cols-2 md:gap-5">
          {WAYS.map((w) => (
            <div key={w.role} className={`relative flex flex-col overflow-hidden rounded-4xl p-6 sm:p-8 lg:p-10 ${w.strong ? "bg-gradient-to-br from-primary to-deep text-white" : "card"}`}>
              <span className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ${w.strong ? "bg-white/15 ring-white/25" : "bg-primary/15 text-accent ring-accent/25"}`}><w.icon size={22} aria-hidden /></span>
              <h3 className="mt-5 text-2xl font-bold lg:text-3xl">{w.title}</h3>
              <ul className={`mb-7 mt-4 space-y-3 ${w.strong ? "text-white/85" : "text-muted"}`}>
                {w.points.map((t) => <li key={t} className="flex gap-3"><Check size={18} className={`mt-0.5 shrink-0 ${w.strong ? "text-white" : "text-accent"}`} aria-hidden />{t}</li>)}
              </ul>
              <Link href={`/signup?role=${w.role}`} className={`mt-auto self-start ${w.strong ? "btn bg-white text-[#141b25]" : "btn-primary"}`}>{w.action} <ArrowRight size={16} aria-hidden /></Link>
            </div>
          ))}
        </div>
      </section>

      <HomeReviews className={`${WRAP} pt-14 md:pt-24`} />

      {/* How it works: title on the left, steps on the right */}
      <section className={`${WRAP} grid gap-6 pt-14 md:gap-12 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:gap-20`} aria-labelledby="how">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionTitle id="how" eyebrow="How it works" title="How Mylance works" body="From the first search to the final approval, every step happens in one place." />
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/how-it-works" className="btn-secondary">Read the full guide <ArrowRight size={14} aria-hidden /></Link>
          </div>
          <p className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
            <Link href="/why-mylance" className="underline-offset-4 hover:text-fg hover:underline">Why Mylance</Link>
            <Link href="/trust-and-safety" className="underline-offset-4 hover:text-fg hover:underline">Trust and safety</Link>
            <Link href="/faq" className="underline-offset-4 hover:text-fg hover:underline">FAQ</Link>
          </p>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className={`glass group relative overflow-hidden rounded-3xl p-5 transition-[translate,border-color] duration-500 hover:-translate-y-1 sm:p-6 ${i === STEPS.length - 1 ? "border-accent/50" : ""}`}>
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

      {/* Fields of work, open to everyone */}
      <section className={`${WRAP} pt-14 md:pt-24`} aria-labelledby="cats">
        <SectionTitle id="cats" eyebrow="Categories" title="Whatever you need done" />
        <ul className="mt-6 flex flex-wrap gap-2.5 sm:mt-8 sm:gap-3">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link href={`/categories/${c.slug}`} className="card inline-flex items-center gap-2.5 !rounded-full px-4 py-2.5 text-sm font-medium transition-transform hover:-translate-y-0.5 sm:px-5 sm:py-3 sm:text-base">
                <c.icon size={18} className="text-accent" aria-hidden />{c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Closing band: slogan on the left, actions on the right */}
      <section className={`${WRAP} pt-14 md:pt-24`} aria-labelledby="cta">
        <div className="relative overflow-hidden rounded-4xl px-6 py-10 sm:px-8 sm:py-14 md:px-14">
          <div aria-hidden className="absolute inset-y-0 left-0 w-[200%] bg-[linear-gradient(110deg,var(--deep),var(--primary),var(--primary-hover),var(--deep),var(--primary),var(--primary-hover),var(--deep))] [animation:band-slide_24s_linear_infinite]" />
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
              <Link href="/signup?role=client" className="btn bg-white px-6 text-[#141b25] hover:-translate-y-0.5">Hire talent</Link>
              <Link href="/signup?role=freelancer" className="btn border border-white/50 px-6 text-white hover:-translate-y-0.5 hover:bg-white/10">Become a freelancer</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
