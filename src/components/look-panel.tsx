"use client";

import { useRef, useSyncExternalStore } from "react";
import { Check, Palette, RotateCcw, Shuffle, X } from "lucide-react";
import { DEFAULT_LOOK, OPTIONS, THEMES, getLook, getServerLook, setLook, subscribeLook, type OptionKey } from "@/lib/look";

const useLook = () => useSyncExternalStore(subscribeLook, getLook, getServerLook);

/** Arrow keys move between the choices of a group, as people expect from radio buttons. */
function onArrows(e: React.KeyboardEvent<HTMLDivElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const next = all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length];
  next?.focus();
  next?.click();
}

/** All theme and appearance choices. Each one applies at once and is remembered in this browser. */
export function LookOptions() {
  const look = useLook();
  const shuffle = () => {
    const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
    // Only the visual choices: never someone's text size or animation setting.
    setLook({ theme: pick(THEMES.slice(1)).id, accent: pick(OPTIONS.accent.values)[0], corners: pick(OPTIONS.corners.values)[0], surface: pick(OPTIONS.surface.values)[0] });
  };
  const radio = (on: boolean) => ({ type: "button" as const, role: "radio", "aria-checked": on, tabIndex: on ? 0 : -1 });

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <button type="button" onClick={shuffle} className="btn-secondary flex-1"><Shuffle size={15} aria-hidden /> Surprise me</button>
        <button type="button" onClick={() => setLook(DEFAULT_LOOK)} className="btn-secondary flex-1"><RotateCcw size={15} aria-hidden /> Reset</button>
      </div>

      <div>
        <p id="look-theme" className="label">Theme</p>
        <div role="radiogroup" aria-labelledby="look-theme" onKeyDown={onArrows} className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]">
          {THEMES.map((t) => {
            const on = look.theme === t.id;
            return (
              <button key={t.id} {...radio(on)} onClick={() => setLook({ theme: t.id })} className="look-opt p-1.5 text-left">
                <span className="relative flex h-12 overflow-hidden rounded-lg border border-line" aria-hidden>
                  {(t.id === "auto" ? ["mylance", "midnight"] : [t.id]).map((id) => (
                    <span key={id} data-theme={id} data-mode={THEMES.find((x) => x.id === id)!.mode} className="flex flex-1 items-end gap-1 p-1.5" style={{ background: "var(--background)" }}>
                      <span className="h-4 w-4 rounded-full" style={{ background: "linear-gradient(135deg, var(--g1), var(--g2) 55%, var(--g3))" }} />
                      <span className="mb-0.5 h-1.5 flex-1 rounded-full" style={{ background: "var(--text-primary)", opacity: 0.7 }} />
                    </span>
                  ))}
                  {on && <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-primary text-white"><Check size={11} strokeWidth={3} /></span>}
                </span>
                <span className="mt-1 block truncate px-0.5 text-xs font-medium">{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {(Object.keys(OPTIONS) as OptionKey[]).map((key) => (
        <div key={key}>
          <p id={`look-${key}`} className="label">{OPTIONS[key].label}</p>
          <div role="radiogroup" aria-labelledby={`look-${key}`} onKeyDown={onArrows} className="flex flex-wrap gap-2">
            {OPTIONS[key].values.map(([id, name]) => {
              const on = look[key] === id;
              return (
                <button key={id} {...radio(on)} onClick={() => setLook({ [key]: id })} className={`look-opt flex min-h-10 items-center gap-2 px-3 py-1.5 text-sm ${on ? "font-semibold" : ""}`}>
                  {key === "accent" && id !== "theme" && <span aria-hidden className="h-4 w-4 rounded-full" style={{ background: ACCENT_DOT[id] }} />}
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">Only you see this. It is saved in this browser.</p>
    </div>
  );
}

const ACCENT_DOT: Record<string, string> = { blue: "#2563eb", violet: "#7c3aed", pink: "#be185d", red: "#c81e1e", orange: "#c2410c", green: "#15803d", teal: "#0f766e", graphite: "#475569" };

/** A row of colour themes to try with one tap, for the welcome page. */
export function ThemeDots({ label }: { label: string }) {
  const look = useLook();
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onArrows} className="flex flex-wrap gap-1.5 sm:gap-2">
      {THEMES.filter((t) => t.id !== "auto").map((t, i) => {
        const on = look.theme === t.id;
        const stop = on || (look.theme === "auto" && i === 0);
        return (
          <button key={t.id} type="button" role="radio" aria-checked={on} aria-label={t.name} title={t.name} tabIndex={stop ? 0 : -1} onClick={() => setLook({ theme: t.id, accent: "theme" })}
            data-theme={t.id} data-mode={t.mode} className={`theme-dot ${on ? "is-on" : ""}`}>
            <span aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

/** The palette button in the top bar and the panel it opens. */
export function LookButton() {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} aria-haspopup="dialog" aria-label="Themes and appearance" title="Themes and appearance" className="glossy-pill grid h-10 w-10 shrink-0 place-items-center">
        <Palette size={17} aria-hidden />
      </button>
      {/* a click on the dialog element itself is a click on the area around the panel's content */}
      <dialog ref={ref} aria-labelledby="look-title" className="look-panel" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 id="look-title" className="text-lg font-bold">Make it yours</h2>
          <button type="button" onClick={close} aria-label="Close" className="glossy-pill grid h-10 w-10 place-items-center"><X size={17} aria-hidden /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4"><LookOptions /></div>
      </dialog>
    </>
  );
}
