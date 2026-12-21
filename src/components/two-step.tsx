"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { confirmTwoStep, logOut, startTwoStep, stopTwoStep, twoStepState, type TwoStepSetup } from "@/lib/auth";
import { LIVE } from "@/lib/backend";
import { useSession } from "@/lib/demo/store";
import { useResult } from "./toast";

function CodeForm({ button, factorId, onDone }: { button: string; factorId?: string; onDone: () => void }) {
  const toast = useResult();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const done = await toast(confirmTwoStep(code, factorId));
    setBusy(false);
    if (done) onDone(); else setCode("");
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="two-step-code" className="label">6-digit code</label>
        <input id="two-step-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus className="input w-40 text-center text-lg tracking-[0.3em]" />
      </div>
      <button type="submit" disabled={busy} className="btn-primary">{busy ? "Checking…" : button}</button>
    </form>
  );
}

/** Covers the site until the code is entered. The database refuses private data until then anyway. */
export function TwoStepGate() {
  const { user } = useSession();
  const [needed, setNeeded] = useState(false);
  const id = user?.id;
  useEffect(() => {
    if (!LIVE) return;
    let live = true;
    void (id ? twoStepState() : Promise.resolve("off" as const)).then((s) => { if (live) setNeeded(s === "needed"); });
    return () => { live = false; };
  }, [id]);
  if (!needed) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="two-step-title" className="fixed inset-0 z-[100] grid place-items-center bg-background/95 px-4">
      <div className="card w-full max-w-md space-y-5 p-8">
        <ShieldCheck size={28} className="text-accent" aria-hidden />
        <h2 id="two-step-title" className="text-xl font-semibold">Enter your login code</h2>
        <p className="text-sm text-muted">Open your authenticator app and type the code it shows for Mylance.</p>
        {/* Reload so every page fetches its data again with the full session. */}
        <CodeForm button="Continue" onDone={() => location.reload()} />
        <button type="button" className="text-sm text-accent hover:underline" onClick={async () => { await logOut(); location.assign("/login"); }}>Log out</button>
        <p className="text-xs text-muted">Lost your phone? Write to us from the contact page and we will check that it is you.</p>
      </div>
    </div>
  );
}

export function TwoStepSettings() {
  const { user } = useSession();
  const toast = useResult();
  const [state, setState] = useState<"loading" | "off" | "on">("loading");
  const [setup, setSetup] = useState<TwoStepSetup | null>(null);
  const [busy, setBusy] = useState(false);
  const id = user?.id;
  useEffect(() => {
    if (!LIVE || !id) return;
    let live = true;
    void twoStepState().then((s) => { if (live) setState(s === "off" ? "off" : "on"); });
    return () => { live = false; };
  }, [id]);
  if (!LIVE || !user) return null;

  const start = async () => {
    setBusy(true);
    const r = await startTwoStep();
    setBusy(false);
    if (toast(r) && r.ok) setSetup(r.data);
  };
  const stop = async () => {
    if (!confirm("Turn off two-step login? Your password alone will open your account.")) return;
    setBusy(true);
    if (await toast(stopTwoStep(), "Two-step login is off.")) setState("off");
    setBusy(false);
  };

  return (
    <section className="card mt-6 space-y-4 p-6">
      <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-accent" aria-hidden /> Two-step login</h2>
      {state === "on" ? (
        <>
          <p className="text-sm text-muted">On. Logging in needs your password and a code from your authenticator app.</p>
          <button type="button" disabled={busy} onClick={stop} className="btn-secondary">Turn off</button>
        </>
      ) : setup ? (
        <>
          <p className="text-sm text-muted">Scan this with an authenticator app such as Google Authenticator, then type the code it shows.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} className="rounded-2xl bg-white p-2" />
          <p className="text-xs text-muted">On this phone already? Enter this key in the app instead: <code className="break-all text-fg">{setup.secret}</code></p>
          <CodeForm button="Turn on" factorId={setup.factorId} onDone={() => { setSetup(null); setState("on"); toast({ ok: true, data: undefined }, "Two-step login is on."); }} />
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Add a code from your phone when you log in, so a stolen password is not enough to open your account.</p>
          <button type="button" disabled={busy || state === "loading"} onClick={start} className="btn-primary">Set up two-step login</button>
        </>
      )}
    </section>
  );
}
