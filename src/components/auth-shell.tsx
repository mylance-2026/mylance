import type { ReactNode } from "react";
import { LogoMark } from "./logo";

const POINTS = [["Connect", "left-1/2 top-0"], ["Grow", "left-[6.7%] top-3/4"], ["Succeed", "left-[93.3%] top-3/4"]];

/** The front page's circle, held still: only one light travels round it, so it stays smooth on any computer. */
function Circle() {
  return (
    <div aria-hidden className="auth-circle relative mx-auto aspect-square select-none">
      <div className="absolute inset-0 rounded-full border border-white/25 bg-white/[0.06]" />
      <div className="auth-light absolute inset-0 rounded-full" />
      <div className="absolute inset-[13%] rounded-full border border-dashed border-white/35" />
      <div className="absolute inset-[28%] grid place-items-center rounded-full bg-white shadow-[0_24px_60px_-20px_rgba(6,10,40,0.6)]"><LogoMark className="w-[68%]" priority /></div>
      {POINTS.map(([label, pos]) => (
        <span key={label} className={`absolute ${pos} flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-surface px-3 py-1 text-[13px] font-semibold text-fg shadow-[0_10px_24px_-10px_rgba(6,10,40,0.6)]`}>
          <span className="h-2 w-2 rounded-full bg-accent" />{label}
        </span>
      ))}
    </div>
  );
}

/** Login, sign-up and every other account step: the front page's coloured panel and circle, with a card on it. */
export function AuthShell({ title, text, children }: { title: ReactNode; text: string; children: ReactNode }) {
  return (
    <section className="auth-page mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 md:py-6 lg:px-12">
      <div className="welcome-panel auth-panel relative isolate grid items-center gap-6 overflow-hidden rounded-4xl px-3 pb-3 pt-7 text-white sm:px-10 sm:py-10 lg:min-h-[min(calc(100svh-10.5rem),44rem)] lg:grid-cols-2 lg:gap-10 lg:px-12 lg:py-7">
        <div className="min-w-0 px-3 text-center sm:px-0">
          <h1 className="text-balance text-[2rem] font-bold leading-[1.06] tracking-tight sm:text-5xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-balance text-white/85 lg:text-lg">{text}</p>
          <div className="mt-11 max-lg:hidden"><Circle /></div>
        </div>
        <div className="auth-card pop-in mx-auto w-full max-w-md rounded-3xl bg-surface p-5 text-fg shadow-[0_30px_60px_-30px_rgba(6,10,40,0.6)] sm:p-8">{children}</div>
      </div>
    </section>
  );
}
