import Link from "next/link";
import { Logo } from "./logo";
import { FOOTER, OWNER, withContent } from "@/lib/site";
import { INSTAGRAM, OPENING_SOON } from "@/lib/opening";
import { InstagramLink } from "./instagram";
import type { HasContent } from "@/lib/server/public-data";

export function SiteFooter({ has }: { has: HasContent }) {
  return (
    <footer className="liquid-glass mx-3 mb-3 mt-16 !rounded-[calc(2rem*var(--r))] md:mt-24 md:!rounded-[calc(2.5rem*var(--r))] md:mx-auto md:w-[calc(100%-3rem)] md:max-w-[1344px] lg:w-[calc(100%-6rem)]">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-5 px-6 py-7 md:gap-8 md:py-12 md:grid-cols-4 md:px-10">
        <div className="col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-3 hidden text-sm text-muted md:block">A marketplace for hiring skilled professionals with clear pricing.</p>
          <p className="mt-2 text-sm font-semibold text-accent md:mt-4">Connect, grow, succeed.</p>
          {OPENING_SOON && <InstagramLink className="mt-3 inline-flex items-center gap-2 text-sm text-muted hover:text-fg">{INSTAGRAM.handle}</InstagramLink>}
          <p className="mt-2 text-sm text-muted">Need help? <a className="copyable inline-block py-1.5 hover:text-fg md:py-0" href={`mailto:${OWNER.email}`}>{OWNER.email}</a></p>
        </div>
        {Object.entries(FOOTER).filter(([title]) => !OPENING_SOON || title === "Legal").map(([title, links]) => (
          <nav key={title} aria-label={title} className={title === "Legal" ? "col-span-2 md:col-span-1" : undefined}>
            <h2 className="text-sm font-semibold">{title}</h2>
            <ul className={`mt-1.5 md:mt-3 md:block md:space-y-2 ${title === "Legal" ? "flex flex-wrap gap-x-5" : ""}`}>
              {withContent(links, has).map((l) => (
                <li key={l.href}><Link href={l.href} className="inline-block py-1.5 text-sm text-muted hover:text-fg md:py-0 md:text-sm">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line py-3.5 text-center md:py-5 text-xs text-muted">© Mylance. All rights reserved.</div>
    </footer>
  );
}
