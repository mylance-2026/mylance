import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CATEGORIES } from "@/lib/site";

/** One large category tile and six smaller ones, across the full width. */
export function CategoryGrid() {
  const [lead, ...rest] = CATEGORIES.slice(0, 7);
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:grid-rows-2 xl:grid-cols-5">
      <li className="col-span-2 lg:row-span-2">
        <Link href={`/categories/${lead.slug}`} className="group relative flex h-full min-h-40 flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-deep p-6 text-white sm:min-h-72 sm:p-8 transition-transform hover:-translate-y-1">
          <span aria-hidden className="absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.28),transparent)] transition-transform duration-700 group-hover:scale-125" />
          <lead.icon size={36} className="relative text-white sm:h-11 sm:w-11" aria-hidden />
          <span className="relative mt-4 text-2xl font-bold sm:mt-5 sm:text-3xl">{lead.name}</span>
          <span className="relative mt-2 max-w-sm text-white/85">{lead.blurb}</span>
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
  );
}
