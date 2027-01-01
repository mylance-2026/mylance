import type { ReactNode } from "react";
import { Globe } from "./globe";
import { LogoMark } from "./logo";

/**
 * Login, sign-up and every other account step: a night panel with the globe rising behind a glowing card.
 * data-theme and data-mode give everything inside the panel dark surfaces; its colours are in scenes.css.
 */
export function AuthShell({ title, text, children }: { title: ReactNode; text: string; children: ReactNode }) {
  return (
    <section className="auth-page mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 md:py-6 lg:px-12">
      <div data-theme="night" data-mode="dark" className="welcome-panel auth-panel relative isolate grid items-center gap-7 overflow-hidden rounded-4xl px-3 pt-7 text-fg sm:px-10 sm:pt-10 lg:min-h-[min(calc(100svh-10.5rem),46rem)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10 lg:px-14 lg:py-8 xl:px-20">
        <Globe />
        <div className="min-w-0 px-3 max-lg:text-center sm:px-0 lg:self-start lg:pt-[clamp(0.5rem,5svh,4rem)]">
          <span className="auth-logo mb-5 inline-grid h-14 w-14 place-items-center rounded-2xl bg-white max-lg:hidden"><LogoMark className="w-10" priority /></span>
          <h1 className="auth-title text-[2.35rem] font-bold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">{title}</h1>
          <p className="mt-3 max-w-md text-balance text-fg/80 max-lg:mx-auto lg:text-lg">{text}</p>
        </div>
        <div className="auth-card pop-in relative isolate mx-auto w-full max-w-md overflow-hidden rounded-3xl p-[1.5px]">
          <span aria-hidden className="auth-rim" />
          <div className="auth-card-in rounded-[calc(2.5rem*var(--r)-1.5px)] p-5 sm:p-8">{children}</div>
        </div>
      </div>
    </section>
  );
}
