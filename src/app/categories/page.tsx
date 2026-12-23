import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES } from "@/lib/site";
import { PageHeader } from "@/components/ui";
import { LayoutGrid } from "lucide-react";

export const metadata: Metadata = { title: "Freelance categories", description: "Find freelancers by field: development, design, writing, marketing, video, audio, business, data, translation and mobile apps.", alternates: { canonical: "/categories" } };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader eyebrow="Categories" icon={LayoutGrid} title="Categories" subtitle="Browse talent by area of expertise." />
      <ul className="mx-auto grid max-w-[1440px] gap-3 px-4 py-6 sm:grid-cols-2 sm:gap-4 sm:px-6 lg:px-12 xl:grid-cols-5">
        {CATEGORIES.map((c) => (
          <li key={c.slug}>
            <Link href={`/categories/${c.slug}`} className="card group flex h-full gap-4 p-5 hover:border-accent xl:flex-col">
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-gradient-to-br from-(--g1) via-(--g2) to-(--g3) text-white transition-transform duration-500 group-hover:scale-110"><c.icon size={22} /></span>
              <span>
                <span className="block font-semibold">{c.name}</span>
                <span className="mt-1 block text-sm text-muted">{c.blurb}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
