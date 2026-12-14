"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isPublic } from "@/lib/data";
import { useDb } from "@/lib/demo/store";
import { SectionTitle } from "./ui";
import { ServiceCard } from "./cards";
import { Loading } from "./guards";

/**
 * The homepage's services block. With published services it shows the newest three;
 * before the first ones exist it shows an honest early-access offer instead of an empty list.
 */
export function FeaturedServices({ className }: { className?: string }) {
  const db = useDb();
  if (!db.ready) return <section className={className} aria-busy="true"><Loading /></section>;
  const rows = db.services.filter(isPublic).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  if (rows.length === 0)
    return (
      <section className={className} aria-labelledby="early">
        <div className="glass grid gap-6 rounded-[2rem] p-6 sm:p-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-center">
          <SectionTitle
            id="early"
            eyebrow="Early access"
            title="Tell us what you need. We match you personally."
            body="We are hand-picking our first freelancers. Post your project and we will introduce you to a vetted freelancer who fits your brief and budget, usually within 24 hours."
          />
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/projects/new" className="btn-primary">Post your project <ArrowRight size={14} aria-hidden /></Link>
            <Link href="/signup?role=freelancer" className="btn-secondary">Apply as a freelancer</Link>
          </div>
        </div>
      </section>
    );
  return (
    <section className={className} aria-labelledby="featured">
      <SectionTitle id="featured" eyebrow="Services" title="Featured services" />
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((s) => <li key={s.id}><ServiceCard s={s} seller={db.users.find((u) => u.id === s.sellerId)} /></li>)}</ul>
    </section>
  );
}
