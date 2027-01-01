"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { Res } from "@/lib/demo/actions";

type R = Res<unknown>;
/** Shows the result; given a promise (a server action), waits for it and resolves to whether it worked. */
type Show = <X extends R | Promise<R>>(r: X, okMsg?: string) => X extends Promise<R> ? Promise<boolean> : boolean;

interface T { id: number; text: string; kind: "ok" | "err" }
const Ctx = createContext<Show>((() => false) as unknown as Show);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const showNow = useCallback((r: R, okMsg?: string) => {
    if (r.ok && !okMsg) return true;
    const t: T = { id: Date.now() + Math.random(), text: r.ok ? okMsg! : r.error, kind: r.ok ? "ok" : "err" };
    setItems((x) => [...x, t]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), 4500);
    return r.ok;
  }, []);
  const show = useCallback(((r: R | Promise<R>, okMsg?: string) =>
    r instanceof Promise
      ? r.then((x) => showNow(x, okMsg), () => showNow({ ok: false, error: "Something went wrong. Please try again." }))
      : showNow(r, okMsg)) as Show, [showNow]);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="fixed bottom-24 right-4 z-[110] ml-4 md:bottom-4 flex max-w-sm flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className="card flex items-start gap-3 px-4 py-3 text-sm shadow-xl">
            {t.kind === "ok" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <XCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

/** Returns a function that toasts the result and tells you whether the action succeeded. */
export const useResult = () => useContext(Ctx);
