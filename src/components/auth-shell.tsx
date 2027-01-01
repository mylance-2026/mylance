import type { ReactNode } from "react";
import { HeroOrbit, PanelBackdrop } from "./scene";

/** Login, sign-up and every other account step: the front page's coloured panel and circle, with a card on it. */
export function AuthShell({ title, text, children }: { title: ReactNode; text: string; children: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 md:py-6 lg:px-12">
      <div className="welcome-panel relative isolate grid items-center gap-6 overflow-hidden rounded-4xl px-3 pb-3 pt-7 text-white sm:px-10 sm:py-10 lg:min-h-[calc(100svh-11rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14 lg:px-14 xl:gap-20 xl:px-20">
        <PanelBackdrop />
        <div className="min-w-0 px-3 max-lg:text-center sm:px-0">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/80">Connect · Grow · Succeed</p>
          <h1 className="mt-3 text-[2rem] font-bold leading-[1.04] tracking-tight sm:text-5xl lg:mt-4 xl:text-6xl">{title}</h1>
          <p className="mt-3 max-w-lg text-white/85 max-lg:mx-auto lg:mt-5 lg:text-lg">{text}</p>
          <div className="mt-10 px-8 max-lg:hidden"><div className="mx-auto max-w-[21rem]"><HeroOrbit /></div></div>
        </div>
        <div className="auth-card pop-in mx-auto w-full max-w-md rounded-3xl bg-surface p-5 text-fg shadow-[0_40px_80px_-40px_rgba(6,10,40,0.7)] sm:p-8">{children}</div>
      </div>
    </section>
  );
}
