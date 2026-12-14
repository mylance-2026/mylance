import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Briefcase, Check, Sparkles, Users } from "lucide-react";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Why Mylance",
  description: "Why clients choose Mylance: quality work at affordable prices, fixed quotes and payment only on approval. And why freelancers sell here.",
  alternates: { canonical: "/why-mylance" },
};

const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12";

export default function WhyMylancePage() {
  return (
    <>
      <PageHeader eyebrow="Why Mylance" icon={Sparkles} title="Built for clients and freelancers" subtitle="One place to find work or talent, agree on a price, deliver and get paid." />
      <section className={`${WRAP} grid gap-3 md:grid-cols-2 md:gap-5`} aria-label="Benefits">
        <div className="relative overflow-hidden rounded-[2rem] border border-accent/30 bg-gradient-to-br from-primary/40 via-[#1d4ed8]/20 to-[#0d1830] p-6 sm:p-8 lg:p-10">
          <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25"><Briefcase size={22} aria-hidden /></span>
          <h2 className="relative mt-5 text-2xl font-bold lg:text-3xl">For clients</h2>
          <ul className="relative mt-4 space-y-3">
            {["Quality work at a fraction of agency rates", "Compare packages with clear prices and delivery times", "Post a project and receive proposals", "Track deliveries, revisions and approvals", "Pay in your own currency, released only when you approve"].map((t) => (
              <li key={t} className="flex gap-3 text-white/85"><Check size={18} className="mt-0.5 shrink-0 text-[#bfdbfe]" aria-hidden />{t}</li>
            ))}
          </ul>
          <Link href="/signup?role=client" className="btn-primary relative mt-6">Hire talent <ArrowRight size={16} aria-hidden /></Link>
        </div>
        <div className="glass relative overflow-hidden rounded-[2rem] p-6 sm:p-8 lg:p-10">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25"><Users size={22} aria-hidden /></span>
          <h2 className="mt-5 text-2xl font-bold lg:text-3xl">For freelancers</h2>
          <ul className="mt-4 space-y-3">
            {["Publish services with Basic, Standard and Premium packages", "Bid on projects that match your skills", "Build a profile backed by verified reviews", "Get paid in your local currency"].map((t) => (
              <li key={t} className="flex gap-3 text-muted"><Check size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />{t}</li>
            ))}
          </ul>
          <Link href="/signup?role=freelancer" className="btn-secondary mt-6">Start selling</Link>
        </div>
      </section>
      <p className={`${WRAP} mt-10 text-center text-sm text-muted`}>
        Questions? Read the <Link href="/faq" className="text-accent hover:underline">FAQ</Link> or see <Link href="/trust-and-safety" className="text-accent hover:underline">how we keep you safe</Link>.
      </p>
    </>
  );
}
