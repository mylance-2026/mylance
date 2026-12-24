"use client";

import { isPublic } from "@/lib/data";
import { useDb } from "@/lib/demo/store";
import { SectionTitle } from "./ui";
import { ServiceCard } from "./cards";

/** The newest three services, with their heading. Shows nothing at all until a service is published. */
export function FeaturedServices({ className }: { className?: string }) {
  const db = useDb();
  const rows = db.services.filter(isPublic).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  if (rows.length === 0) return null;
  return (
    <section className={className} aria-labelledby="featured">
      <SectionTitle id="featured" eyebrow="Services" title="Featured services" />
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((s) => <li key={s.id}><ServiceCard s={s} seller={db.users.find((u) => u.id === s.sellerId)} /></li>)}</ul>
    </section>
  );
}
