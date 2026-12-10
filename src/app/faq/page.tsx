import type { Metadata } from "next";
import Link from "next/link";
import { CircleHelp, Mail, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { FAQ } from "@/lib/home-content";
import { jsonLd } from "@/lib/server/public-data";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about hiring freelancers from India on Mylance: how it works, fees, payment protection, currencies and disputes.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }) }} />
      <PageHeader eyebrow="FAQ" icon={CircleHelp} title="Frequently asked questions" subtitle="Can't find what you need? We're happy to help." />
      <div className="mx-auto grid max-w-3xl content-start gap-3 px-4 sm:px-6">
        {FAQ.map((f) => (
          <details key={f.q} className="glass group rounded-2xl px-5 py-4 transition-colors open:border-accent/40 sm:rounded-3xl sm:px-6 sm:py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {f.q}
              <Plus size={18} className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden />
            </summary>
            <p className="mt-3 text-sm leading-6 text-muted">{f.a}</p>
          </details>
        ))}
        <div className="mt-6 flex justify-center">
          <Link href="/contact" className="btn-secondary"><Mail size={16} aria-hidden /> Contact us</Link>
        </div>
      </div>
    </>
  );
}
