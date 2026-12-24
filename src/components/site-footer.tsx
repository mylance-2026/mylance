import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Logo } from "./logo";
import { FOOTER, withContent } from "@/lib/site";
import type { HasContent } from "@/lib/server/public-data";

export function SiteFooter({ has }: { has: HasContent }) {
  return (
    <footer className="site-footer liquid-glass mx-3 mb-3 mt-16 !rounded-[calc(2rem*var(--r))] md:mt-24 md:!rounded-[calc(2.5rem*var(--r))] md:mx-auto md:w-[calc(100%-3rem)] md:max-w-[1344px] lg:w-[calc(100%-6rem)]">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-5 px-6 py-7 md:gap-8 md:py-12 md:grid-cols-4 md:px-10">
        <div className="col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-3 hidden text-sm text-muted md:block">A marketplace for hiring skilled professionals with clear pricing.</p>
          <p className="mt-2 text-sm font-semibold text-accent md:mt-4">Connect, grow, succeed.</p>
        </div>
        {Object.entries(FOOTER).map(([title, links]) => (
          <nav key={title} aria-label={title} className="max-md:hidden">
            <h2 className="text-sm font-semibold">{title}</h2>
            <ul className="mt-3 space-y-2">{withContent(links, has).map((l) => <li key={l.href}><Link href={l.href} className="inline-block text-sm text-muted hover:text-fg">{l.label}</Link></li>)}</ul>
          </nav>
        ))}
        {/* phones: folded, so the end of a page is one thumb away */}
        <div className="col-span-2 divide-y divide-line md:hidden">
          {Object.entries(FOOTER).map(([title, links]) => (
            <details key={title} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">{title}<ChevronDown size={16} className="text-muted transition-transform group-open:rotate-180" aria-hidden /></summary>
              <ul className="grid grid-cols-2 gap-x-4 pb-3">{withContent(links, has).map((l) => <li key={l.href}><Link href={l.href} className="block py-2 text-sm text-muted">{l.label}</Link></li>)}</ul>
            </details>
          ))}
        </div>
      </div>
      <div className="border-t border-line py-3.5 text-center md:py-5 text-xs text-muted">© Mylance. All rights reserved.</div>
    </footer>
  );
}
