import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 pb-6 pt-14 md:pt-20">
      <div aria-hidden className="pointer-events-none absolute -top-10 left-0 h-56 w-[min(36rem,90vw)] rounded-full bg-[radial-gradient(closest-side,rgba(59,130,246,0.35),transparent)] blur-2xl" />
      <h1 className="relative max-w-4xl text-4xl font-bold leading-[1.08] tracking-tight md:text-5xl">
        <span className="text-gradient">{title}</span>
      </h1>
      {subtitle && <p className="relative mt-4 max-w-2xl text-lg text-muted">{subtitle}</p>}
      <div aria-hidden className="relative mt-8 h-px w-full bg-gradient-to-r from-accent/60 via-white/10 to-transparent" />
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
