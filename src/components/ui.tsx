import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Top of a page, Apple-style: a small icon tile, a coloured label, a large tight title and a calm
 * line under it, centred with generous space. Pages can add their own element under it.
 */
export function PageHeader({
  title, subtitle, eyebrow, icon: Icon, children,
}: { title: string; subtitle?: string; eyebrow?: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <header className="mx-auto max-w-[1440px] px-5 pb-6 pt-8 text-left sm:px-6 md:pb-16 md:pt-24 md:text-center lg:px-12">
      {Icon && (
        <span aria-hidden className="pop-in mx-auto mb-6 hidden h-16 w-16 md:grid place-items-center rounded-[1.25rem] bg-gradient-to-b from-[#3b8cff] to-[#1d4ed8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_18px_40px_-14px_rgba(10,132,255,0.8)]">
          <Icon size={30} strokeWidth={1.8} />
        </span>
      )}
      {eyebrow && <p className="eyebrow rise md:justify-center">{eyebrow}</p>}
      <h1 className="rise mt-2 max-w-4xl text-[2rem] font-bold md:mx-auto md:mt-3 leading-[1.04] tracking-[-0.035em] sm:text-6xl xl:text-7xl" style={{ ["--d" as string]: 1 }}>
        {title}
      </h1>
      {subtitle && <p className="rise mt-3 max-w-2xl text-base leading-relaxed text-muted md:mx-auto md:mt-5 md:text-xl" style={{ ["--d" as string]: 2 }}>{subtitle}</p>}
      {children && <div className="rise mt-5 md:mt-8" style={{ ["--d" as string]: 3 }}>{children}</div>}
    </header>
  );
}

/** Section heading used across pages: a short eyebrow, a title and an optional line under it. */
export function SectionTitle({ eyebrow, title, body, id, center }: { eyebrow?: string; title: string; body?: string; id?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="mt-2 text-3xl font-bold tracking-[-0.03em] md:text-5xl">{title}</h2>
      {body && <p className="mt-3 text-lg text-muted">{body}</p>}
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
