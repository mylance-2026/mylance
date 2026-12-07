import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { LogoMark } from "./logo";

/**
 * Top of a page, in the home page's style: an eyebrow, a large title whose last word glows,
 * a short line under it and, on wide screens, a floating glass emblem circled by orbit rings.
 */
export function PageHeader({
  title, subtitle, eyebrow = "Mylance", icon: Icon, chips = [],
}: { title: string; subtitle?: string; eyebrow?: string; icon?: LucideIcon; chips?: string[] }) {
  const words = title.trim().split(/\s+/);
  const last = words.pop();
  const orbitChips = chips.slice(0, 3);
  const spots = ["left-1/2 top-0", "left-[6.7%] top-3/4", "left-[93.3%] top-3/4"];
  return (
    <div className="relative mx-auto grid max-w-[1440px] items-center gap-10 overflow-x-clip px-4 pb-8 pt-12 sm:px-6 md:pt-16 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-12 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div aria-hidden className="pointer-events-none absolute -top-10 left-0 h-64 w-[min(40rem,90vw)] rounded-full bg-[radial-gradient(closest-side,rgba(59,130,246,0.32),transparent)]" />
      <div className="relative min-w-0">
        <p className="eyebrow rise"><span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(96,165,250,1)]" />{eyebrow}</p>
        <h1 className="rise mt-5 max-w-4xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl" style={{ ["--d" as string]: 1 }}>
          {words.length > 0 && <>{words.join(" ")} </>}<span className="text-gradient">{last}</span>
        </h1>
        {subtitle && <p className="rise mt-5 max-w-2xl text-lg text-muted" style={{ ["--d" as string]: 2 }}>{subtitle}</p>}
        <div aria-hidden className="rise mt-8 h-px w-full bg-gradient-to-r from-accent/60 via-white/10 to-transparent" style={{ ["--d" as string]: 3 }} />
      </div>
      <div aria-hidden className="pop-in relative mx-auto hidden aspect-square w-full lg:block">
        <div className="absolute inset-[18%] rounded-full bg-[radial-gradient(closest-side,rgba(59,130,246,0.5),rgba(29,78,216,0.12)_60%,transparent)] [animation:pulse-glow_7s_ease-in-out_infinite]" />
        <div className="absolute inset-[6%] rounded-full border border-white/10" />
        <div className="absolute inset-[20%] rounded-full border border-dashed border-accent/25" />
        <div className="absolute inset-[6%] [animation:orbit_48s_linear_infinite]">
          {orbitChips.map((c, i) => (
            <div key={c} className={`absolute ${spots[i]} -translate-x-1/2 -translate-y-1/2`}>
              <div className="[animation:orbit-rev_48s_linear_infinite]">
                <span className="glass flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-[0_10px_30px_-10px_rgba(59,130,246,0.9)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(96,165,250,1)]" />{c}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="absolute inset-[32%] grid place-items-center [animation:float-y_6s_ease-in-out_infinite]">
          {Icon ? (
            <span className="liquid-glass grid aspect-square w-full place-items-center !rounded-[2rem] text-accent">
              <Icon className="h-[42%] w-[42%] drop-shadow-[0_0_18px_rgba(96,165,250,0.9)]" strokeWidth={1.6} />
            </span>
          ) : <LogoMark className="w-full" />}
        </div>
      </div>
    </div>
  );
}

/** Section heading used across pages: a short eyebrow, a title and an optional line under it. */
export function SectionTitle({ eyebrow, title, body, id, center }: { eyebrow?: string; title: string; body?: string; id?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="mt-3 text-3xl font-bold tracking-tight md:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-muted">{body}</p>}
    </div>
  );
}

export function EmptyState({
  icon: Icon, title, body, action,
}: { icon: LucideIcon; title: string; body: string; action?: { href: string; label: string } }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-primary/30 to-primary/5 text-accent ring-1 ring-accent/30"><Icon size={24} aria-hidden /></span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-muted">{body}</p>
      {action && <Link href={action.href} className="btn-primary mt-6">{action.label}</Link>}
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 3 }, (_, i) => <li key={i} className="card h-56 animate-pulse" />)}
    </ul>
  );
}

export function Field({ id, label, children, hint }: { id: string; label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function NotConnected({ children = "This action is not connected yet." }: { children?: ReactNode }) {
  return <p className="text-xs text-muted">{children}</p>;
}

export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 text-muted [&_h2]:mb-3 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-fg [&_p]:mb-4 [&_p]:leading-7 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mb-1">
      {children}
    </div>
  );
}
