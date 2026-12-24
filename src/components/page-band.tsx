import { ViewTransition, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Orbits } from "./scene";

/** The front page's moving colours, used behind every coloured panel. */
export function BandBackdrop() {
  return (
    <>
      <div aria-hidden className="absolute inset-y-0 left-0 -z-10 w-[200%] bg-[linear-gradient(110deg,var(--deep),var(--primary),var(--primary-hover),var(--deep),var(--primary),var(--primary-hover),var(--deep))] [animation:band-slide_24s_linear_infinite]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.25),transparent_60%)]" />
    </>
  );
}

/**
 * Makes a coloured panel "the same object" on every page: when both the old and the new page have
 * one, the browser glides it from one place and size to the other. Use it once per page.
 */
export function SharedBand({ children }: { children: ReactNode }) {
  return <ViewTransition name="page-band" share="band" default="none">{children}</ViewTransition>;
}

/** The panel while a page is still loading, so it glides in first and the words follow. */
export function BandSkeleton({ large }: { large?: boolean }) {
  return <SharedBand><div aria-hidden className={`page-band ${large ? "h-44 md:h-52" : "mb-6 h-28"}`}><BandBackdrop /></div></SharedBand>;
}

/** The top of every page inside the site: the front page's coloured panel, in a smaller size. */
export function PageBand({ title, subtitle, eyebrow, icon: Icon, actions, children, large }: {
  title: ReactNode; subtitle?: ReactNode; eyebrow?: string; icon?: LucideIcon; actions?: ReactNode; children?: ReactNode; large?: boolean;
}) {
  return (
    <SharedBand>
      <header className={`page-band page-top ${large ? "px-6 py-8 sm:px-10 md:py-12 lg:px-14" : "mb-6 px-5 py-6 sm:px-7 sm:py-7"}`}>
        <div aria-hidden className="band-clip absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <BandBackdrop />
          <Orbits id="band" inner />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
          <div className="flex min-w-0 max-w-3xl items-center gap-4 sm:gap-5">
            {Icon && <span aria-hidden className={`hidden shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 sm:grid ${large ? "h-16 w-16" : "h-13 w-13"}`}><Icon size={large ? 28 : 23} strokeWidth={1.8} /></span>}
            <div className="min-w-0">
              {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/80">{eyebrow}</p>}
              <h1 className={`break-words font-bold tracking-[-0.03em] ${eyebrow ? "mt-2" : ""} ${large ? "text-[2.1rem] leading-[1.06] md:text-5xl" : "text-[1.75rem] leading-[1.1] md:text-4xl"}`}>{title}</h1>
              {subtitle && <div className={`mt-2 text-white/85 ${large ? "text-base md:text-lg" : "text-sm md:text-base"}`}>{subtitle}</div>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
        </div>
        {children}
      </header>
    </SharedBand>
  );
}
