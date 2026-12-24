import Link from "next/link";
import { Logo } from "./logo";
import { FOOTER, withContent } from "@/lib/site";
import type { HasContent } from "@/lib/server/public-data";

export function SiteFooter({ has }: { has: HasContent }) {
  return (
    <footer className="liquid-glass mx-3 mb-3 mt-16 !rounded-[calc(2rem*var(--r))] md:mt-24 md:!rounded-[calc(2.5rem*var(--r))] md:mx-auto md:w-[calc(100%-3rem)] md:max-w-[1344px] lg:w-[calc(100%-6rem)]">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-8 px-6 py-10 md:py-12 md:grid-cols-4 md:px-10">
        <div className="col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-3 text-sm text-muted">A marketplace for hiring skilled professionals with clear pricing.</p>
          <p className="mt-4 text-sm font-semibold text-accent">Connect, grow, succeed.</p>
        </div>
        {Object.entries(FOOTER).map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2 className="text-sm font-semibold">{title}</h2>
            <ul className="mt-2 space-y-0.5 md:mt-3 md:space-y-2">
              {withContent(links, has).map((l) => (
                <li key={l.href}><Link href={l.href} className="inline-block py-1.5 text-[15px] text-muted hover:text-fg md:py-0 md:text-sm">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">© Mylance. All rights reserved.</div>
    </footer>
  );
}
