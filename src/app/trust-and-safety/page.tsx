import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { SCAMS, TRUST } from "@/lib/home-content";

export const metadata: Metadata = {
  title: "Trust and safety",
  description: "How Mylance protects payments, reviews and privacy for clients and freelancers.",
  alternates: { canonical: "/trust-and-safety" },
};

const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12";

export default function TrustPage() {
  return (
    <>
      <PageHeader eyebrow="Trust" icon={ShieldCheck} title="Trust and safety" subtitle="Clear rules for money, reviews and privacy, the same for everyone." />
      <ul className={`${WRAP} grid gap-3 sm:grid-cols-2 md:gap-5`}>
        {TRUST.map((t) => (
          <li key={t.title} className="card flex gap-4 p-6 md:p-8">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary/35 to-primary/5 text-accent ring-1 ring-accent/30"><t.icon size={22} aria-hidden /></span>
            <div>
              <h2 className="text-lg font-semibold">{t.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{t.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <section id="scams" className={`${WRAP} mt-14 scroll-mt-24`} aria-labelledby="scams-title">
        <h2 id="scams-title" className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">How to spot a scam</h2>
        <p className="mt-3 max-w-2xl text-muted">Most scams use the same few tricks. If you see one, stop answering and press Report in the conversation or on the profile.</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3 md:gap-5">
          {SCAMS.map((g) => (
            <div key={g.title} className="card p-6 md:p-8"><h3 className="text-lg font-semibold">{g.title}</h3><ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">{g.items.map((i) => <li key={i}>{i}</li>)}</ul></div>
          ))}
        </div>
      </section>
      <p className={`${WRAP} mt-10 text-center text-sm text-muted`}>
        Something wrong with an order? Open a dispute from the order, or <Link href="/contact" className="text-accent hover:underline">contact us</Link>. See also the <Link href="/community-guidelines" className="text-accent hover:underline">community guidelines</Link>.
      </p>
    </>
  );
}
