import type { Metadata } from "next";
import Link from "next/link";
import {
  Search, Wallet, MessageSquare, FileCheck2, ArrowRight, Briefcase, Check, Plus, Users,
} from "lucide-react";
import { CATEGORIES } from "@/lib/site";
import { GoHomeWhenSignedIn, HomeReviews } from "@/components/home-feed";
import { SectionTitle } from "@/components/ui";
import { ThemeDots } from "@/components/look-panel";
import { FAQ } from "@/lib/home-content";
import { HeroOrbit } from "@/components/scene";
import { InstagramLink } from "@/components/instagram";
import { JoinEarly } from "@/components/early";
import { OPENING_SOON } from "@/lib/opening";
import { hasContent } from "@/lib/server/public-data";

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

const SOON_TITLE = "Mylance — Opening soon";
const SOON_TEXT = "Find skilled people for your work, or find work for your skills. Mylance opens soon.";
export const metadata: Metadata = OPENING_SOON
  ? { title: { absolute: SOON_TITLE }, description: SOON_TEXT, alternates: { canonical: "/" }, openGraph: { type: "website", siteName: "Mylance", url: "/", title: SOON_TITLE, description: SOON_TEXT }, twitter: { card: "summary_large_image", title: SOON_TITLE, description: SOON_TEXT } }
  : { alternates: { canonical: "/" } };

const SLOGAN = ["Connect", "Grow", "Succeed"];
// The pricing page is closed before the opening, so that answer stands on its own.
const QUESTIONS = FAQ.slice(0, 5).map((f) => (OPENING_SOON ? { ...f, a: f.a.replace("See the pricing page for how it is calculated.", "You see it before you commit.") } : f));
const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12";

export default async function Home() {
  const has = await hasContent();
  return (
    <>
      {!OPENING_SOON && <GoHomeWhenSignedIn />}
      {/* The welcome panel: the slogan, the two ways in and the visitor's own colours */}
      <section className={`${WRAP} pt-4 md:pt-6`} aria-labelledby="welcome">
        <div className="welcome-panel relative isolate overflow-hidden rounded-4xl px-6 pb-8 pt-9 text-white sm:px-10 md:py-12 lg:px-14 xl:px-16">
          <div aria-hidden className="absolute inset-y-0 left-0 -z-10 w-[200%] bg-[linear-gradient(110deg,var(--deep),var(--primary),var(--primary-hover),var(--deep),var(--primary),var(--primary-hover),var(--deep))] [animation:band-slide_24s_linear_infinite]" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.25),transparent_60%)]" />
          <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="min-w-0">
              {OPENING_SOON && <p className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-white/15 px-4 py-1.5 text-sm font-semibold sm:text-base"><span aria-hidden className="h-2 w-2 rounded-full bg-white motion-safe:animate-pulse" />Opening soon</p>}
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/80 sm:text-sm">{SLOGAN.join(" · ")}</p>
              <h1 id="welcome" className="mt-4 text-[2.6rem] font-bold leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">Your next project starts here.</h1>
              <p className="mt-5 max-w-xl text-lg text-white/85 xl:text-xl">Find skilled people for your work, or find work for your skills. Agree on a price, build it together and get it done, all in one place.</p>
              {OPENING_SOON ? <>
              <div className="mt-8 flex flex-wrap gap-3">
                <JoinEarly className="btn h-12 bg-white px-6 text-[#141b25] hover:-translate-y-0.5" />
                <InstagramLink className="btn h-12 border border-white/50 px-6 text-white hover:-translate-y-0.5 hover:bg-white/10" />
              </div>
              <p className="mt-5 text-sm text-white/85">
                We are getting everything ready. Joining is free. Already have an account? <Link href="/login" className="font-semibold text-white underline underline-offset-4">Log in</Link>
              </p>
              </> : <>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/signup?role=client" className="btn h-12 bg-white px-6 text-[#141b25] hover:-translate-y-0.5">Hire talent <ArrowRight size={16} aria-hidden /></Link>
                <Link href="/signup?role=freelancer" className="btn h-12 border border-white/50 px-6 text-white hover:-translate-y-0.5 hover:bg-white/10">Become a freelancer</Link>
              </div>
              <p className="mt-5 text-sm text-white/85">
                Joining is free. Already have an account? <Link href="/login" className="font-semibold text-white underline underline-offset-4">Log in</Link>
              </p>
              </>}
            </div>
            <div className="min-w-0 px-5 py-4 sm:px-14 lg:px-2 lg:py-8"><HeroOrbit /></div>
          </div>
          <div className="mt-8 flex flex-col gap-3 border-t border-white/20 pt-6 md:flex-row md:items-center md:justify-between md:gap-8">
            <p className="text-sm text-white/85"><strong className="block text-base text-white">Make yourself at home</strong>Pick the colours you like. The whole site follows.</p>
            <ThemeDots label="Colour theme" />
          </div>
        </div>
      </section>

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
              {OPENING_SOON ? <JoinEarly role={w.role} className={`mt-auto self-start ${w.strong ? "btn bg-white text-[#141b25]" : "btn-primary"}`} /> : <Link href={`/signup?role=${w.role}`} className={`mt-auto self-start ${w.strong ? "btn bg-white text-[#141b25]" : "btn-primary"}`}>{w.action} <ArrowRight size={16} aria-hidden /></Link>}
            </div>
          ))}
        </div>
      </section>

      {/* Before the first services are published: a personal matching offer instead of empty lists */}
      {!OPENING_SOON && !has.services && (
        <section className={`${WRAP} pt-14 md:pt-24`} aria-labelledby="early">
          <div className="card grid items-center gap-6 p-6 sm:p-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-12 lg:p-14">
            <SectionTitle id="early" eyebrow="Early access" title="Tell us what you need. We match you personally." body="We are hand-picking our first freelancers. Post your project and we will introduce you to a vetted freelancer who fits your brief and budget, usually within 24 hours." />
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link href="/projects/new" className="btn-primary">Post your project <ArrowRight size={16} aria-hidden /></Link>
              <Link href="/signup?role=freelancer" className="btn-secondary">Apply as a freelancer</Link>
            </div>
          </div>
        </section>
      )}

      {/* How it works: title on the left, steps on the right */}
      <section className={`${WRAP} grid gap-6 pt-14 md:gap-12 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:gap-20`} aria-labelledby="how">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionTitle id="how" eyebrow="How it works" title="How Mylance works" body="From the first search to the final approval, every step happens in one place." />
          {!OPENING_SOON && <>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/how-it-works" className="btn-secondary">Read the full guide <ArrowRight size={14} aria-hidden /></Link>
          </div>
          <p className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
            <Link href="/why-mylance" className="underline-offset-4 hover:text-fg hover:underline">Why Mylance</Link>
            <Link href="/trust-and-safety" className="underline-offset-4 hover:text-fg hover:underline">Trust and safety</Link>
            <Link href="/faq" className="underline-offset-4 hover:text-fg hover:underline">FAQ</Link>
          </p>
          </>}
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

      {/* Fields of work, open to everyone once there are services to find */}
      {!OPENING_SOON && has.services && (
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
      )}

      <HomeReviews className={`${WRAP} pt-14 md:pt-24`} />

      {/* First questions, then the way in once more */}
      <section className={`${WRAP} grid gap-6 pt-14 md:gap-12 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:gap-20`} aria-labelledby="questions">
        <div>
          <SectionTitle id="questions" eyebrow="Good to know" title="Before you join" />
          {OPENING_SOON ? <JoinEarly className="btn-primary mt-6" /> : <Link href="/signup" className="btn-primary mt-6">Create your account <ArrowRight size={16} aria-hidden /></Link>}
        </div>
        <div className="space-y-3">
          {QUESTIONS.map((f) => (
            <details key={f.q} className="card group p-5 sm:px-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">{f.q}<Plus size={18} className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden /></summary>
              <p className="mt-3 leading-7 text-muted">{f.a}</p>
            </details>
          ))}
          {!OPENING_SOON && <Link href="/faq" className="inline-flex items-center gap-1 pt-2 text-sm font-semibold text-accent hover:underline">All questions <ArrowRight size={14} aria-hidden /></Link>}
        </div>
      </section>
    </>
  );
}
