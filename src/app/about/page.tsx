import type { Metadata } from "next";
import { PageHeader, SectionTitle } from "@/components/ui";
import Link from "next/link";
import { ArrowRight, Lock, Sparkles, Star, Tag } from "lucide-react";

export const metadata: Metadata = { title: "About Mylance", description: "Mylance bridges skilled freelancers in India and clients worldwide, so great work is paid fairly. Connect, grow, succeed.", alternates: { canonical: "/about" } };

const BELIEFS = [
  { icon: Tag, title: "Clear prices", body: "Pricing and fees should be clear before anyone commits." },
  { icon: Star, title: "Honest reviews", body: "Reviews should come only from real, completed work." },
  { icon: Lock, title: "Private work", body: "Private project files and conversations should stay private." },
];
const SLOGAN = [
  ["Connect", "Clients and freelancers find each other by skill, price and way of working."],
  ["Grow", "Every finished order adds experience, reviews and people you can work with again."],
  ["Succeed", "Good work gets delivered, approved and paid."],
];
const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12";

export default function About() {
  return (
    <>
      <PageHeader eyebrow="Our story" icon={Sparkles} title="About Mylance" subtitle="Mylance makes it easier for businesses to discover skilled professionals, hire confidently, manage projects and pay through a transparent marketplace." />
      <section className={`${WRAP} pt-4`} aria-labelledby="slogan">
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-primary to-deep p-6 text-white sm:p-10 lg:p-14">
          <h2 id="slogan" className="text-3xl font-bold tracking-tight md:text-5xl">Two people, one M</h2>
          <p className="mt-3 max-w-2xl text-lg text-white/85">Our logo is two people working side by side. That is the whole idea.</p>
          <ol className="mt-8 grid gap-6 md:mt-12 md:grid-cols-3 md:gap-10">
            {SLOGAN.map(([t, b]) => <li key={t} className="border-t border-white/30 pt-4"><h3 className="text-xl font-bold">{t}</h3><p className="mt-1.5 text-white/85">{b}</p></li>)}
          </ol>
        </div>
      </section>
      <section className={`${WRAP} pt-14 md:pt-20`} aria-labelledby="beliefs">
        <SectionTitle id="beliefs" title="What we believe" />
        <ul data-no-reveal className="swipe swipe-s mt-5 grid gap-3 sm:gap-4 md:mt-8 md:grid-cols-3">
          {BELIEFS.map((b) => (
            <li key={b.title} className="card p-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25"><b.icon size={20} aria-hidden /></span>
              <h3 className="mt-5 text-lg font-semibold">{b.title}</h3>
              <p className="mt-1.5 text-muted">{b.body}</p>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup" className="btn-primary">Join Mylance <ArrowRight size={16} aria-hidden /></Link>
          <Link href="/contact" className="btn-secondary">Contact us</Link>
        </div>
      </section>
    </>
  );
}
