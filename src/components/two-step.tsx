"use client";

import { useEffect, useId, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Check, Copy, Download, KeyRound, ShieldCheck, Smartphone, TriangleAlert } from "lucide-react";
import { confirmTwoStep, enterRecoveryCode, logOut, newRecoveryCodes, recoveryCodesSaved, recoveryStatus, startTwoStep, stopTwoStep, twoStepState, type RecoveryCodes, type TwoStepSetup } from "@/lib/auth";
import { LIVE } from "@/lib/backend";
import { OWNER } from "@/lib/site";
import { useSession } from "@/lib/demo/store";
import { useQueryParam } from "@/lib/use-query";
import { AuthShell } from "./auth-shell";
import { useResult } from "./toast";

const APPS = {
  ios: { name: "App Store", note: "iPhone and iPad", url: "https://apps.apple.com/app/google-authenticator/id388497605" },
  android: { name: "Google Play", note: "Android phones", url: "https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2" },
};
const device = (): keyof typeof APPS | "computer" => (/iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "computer");
const useDevice = () => useSyncExternalStore(() => () => {}, device, () => "computer" as const);

/** One big field: six digits from the app, or a recovery code. */
function CodeForm({ button, label, recovery, check, onDone }: { button: string; label: string; recovery?: boolean; check: (code: string) => ReturnType<typeof confirmTwoStep>; onDone: () => void }) {
  const id = useId();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const r = await check(code).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }));
    setBusy(false);
    if (r.ok) return onDone();
    setError(r.error);
    if (!recovery) setCode("");
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor={id} className="label">{label}</label>
      <input
        id={id} value={code} onChange={(e) => setCode(recovery ? e.target.value.toUpperCase() : e.target.value.replace(/[^\d ]/g, ""))} required autoFocus
        inputMode={recovery ? "text" : "numeric"} autoComplete={recovery ? "off" : "one-time-code"} autoCapitalize="characters" spellCheck={false}
        maxLength={recovery ? 20 : 7} placeholder={recovery ? "XXXX-XXXX-XXXX" : "000000"}
        className={`input h-14 text-center font-mono font-semibold placeholder:opacity-40 ${recovery ? "text-lg tracking-wider" : "!text-2xl tracking-[0.35em]"}`}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <button type="submit" disabled={busy} aria-busy={busy} className="btn-primary mt-4 h-12 w-full text-[15px]">{busy ? <><span className="spinner" aria-hidden /> Checking…</> : button}</button>
    </form>
  );
}

/** Covers the whole site with the same look as the login page. */
function Cover({ label, children }: { label: string; children: ReactNode }) {
  useEffect(() => {
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = before; };
  }, []);
  // Straight under <body>: inside a card, "fixed" would mean fixed to the card.
  return createPortal(<div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[100] grid items-center overflow-y-auto bg-background">{children}</div>, document.body);
}

/** Covers the site until the code is entered. The database refuses private data until then anyway. */
export function TwoStepGate() {
  const { user } = useSession();
  const [needed, setNeeded] = useState(false);
  const [lost, setLost] = useState(false);
  const id = user?.id;
  useEffect(() => {
    if (!LIVE) return;
    let live = true;
    void (id ? twoStepState() : Promise.resolve("off" as const)).then((s) => { if (live) setNeeded(s === "needed"); });
    return () => { live = false; };
  }, [id]);
  if (!needed) return null;
  // A full page load, so every page fetches its data again with the full session.
  const enter = () => { if (["/", "/login", "/signup", "/owner"].includes(location.pathname)) location.assign("/home"); else location.reload(); };
  const enterWithoutPhone = () => { if (location.pathname === "/reset-password") location.reload(); else location.assign("/dashboard/settings?two-step=setup"); };
  return (
    <Cover label="Enter your login code">
      <AuthShell title="One last step." text="A code from your phone, so nobody else can open your account.">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25">{lost ? <KeyRound size={26} aria-hidden /> : <ShieldCheck size={26} aria-hidden />}</span>
        <h2 className="mt-4 text-center text-2xl font-bold tracking-tight">{lost ? "Use a recovery code" : "Enter your login code"}</h2>
        <p className="mb-5 mt-2 text-center text-sm text-muted">{lost ? "Type any one of the codes you downloaded. They are also in an email from Mylance called “Your Mylance recovery codes”." : "Open your authenticator app and type the code it shows for Mylance."}</p>
        {lost ? <CodeForm key="lost" recovery label="Recovery code" button="Open my account" check={enterRecoveryCode} onDone={enterWithoutPhone} />
          : <CodeForm key="app" label="6-digit code" button="Continue" check={(c) => confirmTwoStep(c)} onDone={enter} />}
        {lost && <p className="mt-3 text-center text-xs text-muted">This removes the lost phone from your account. You link your new one right after. No codes left? Write to <a href={`mailto:${OWNER.email}`} className="text-accent hover:underline">{OWNER.email}</a> from your account&apos;s email address and we check that it is you.</p>}
        <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
          <button type="button" className="text-accent hover:underline" onClick={() => setLost(!lost)}>{lost ? "I have my phone" : "Lost your phone?"}</button>
          <button type="button" className="text-muted hover:underline" onClick={async () => { await logOut(); location.assign("/"); }}>Log out</button>
        </div>
      </AuthShell>
    </Cover>
  );
}

const STEPS = ["Get the app", "Link it", "Save your codes"];

/** The setup, one step per screen. The last step only closes once the recovery codes are downloaded. */
function Setup({ email, codesOnly, onClose }: { email: string; codesOnly?: boolean; onClose: () => void }) {
  const toast = useResult();
  const on = useDevice();
  const [step, setStep] = useState(codesOnly ? 2 : 0);
  const [setup, setSetup] = useState<TwoStepSetup | null>(null);
  const [set, setSet] = useState<RecoveryCodes | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const link = async () => {
    setBusy(true);
    const r = await startTwoStep();
    setBusy(false);
    if (toast(r) && r.ok) { setSetup(r.data); setStep(1); }
  };
  const makeCodes = async () => {
    setStep(2);
    setBusy(true);
    setFailed(false);
    const r = await newRecoveryCodes();
    setBusy(false);
    if (toast(r) && r.ok) setSet(r.data); else setFailed(true);
  };
  const download = async () => {
    if (!set) return;
    const text = `Mylance recovery codes\r\nAccount: ${email}\r\nMade on: ${new Date().toLocaleDateString()}\r\n\r\n${set.codes.join("\r\n")}\r\n\r\nLost your phone? Log in with your password, choose "Lost your phone?" and type any one of these codes.\r\nKeep this file private. New codes replace these.\r\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "mylance-recovery-codes.txt" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setSaved(true);
    await recoveryCodesSaved();
  };
  const copy = (text: string, done: string) => void navigator.clipboard.writeText(text).then(() => toast({ ok: true, data: undefined }, done), () => toast({ ok: false, error: "Could not copy. Select the text instead." }));
  // Closing the tab before the codes are saved asks first.
  const unsaved = Boolean(set) && !saved;
  useEffect(() => {
    if (!unsaved) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  const stores = on === "computer" ? [APPS.ios, APPS.android] : [APPS[on]];
  return (
    <Cover label="Set up two-step login">
      <AuthShell title="Lock your account." text="Your password, plus a code only your phone knows. It takes two minutes.">
        {!codesOnly && (
          <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Steps">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={i === step ? "step" : undefined} className={`border-t-4 pt-2 text-xs font-semibold ${i <= step ? "border-primary text-fg" : "border-line text-muted"}`}>{i < step && <Check size={13} className="mr-1 inline text-success" aria-hidden />}{s}</li>
            ))}
          </ol>
        )}

        {step === 0 && (
          <div className="swap">
            <h2 className="text-2xl font-bold tracking-tight">Get Google Authenticator</h2>
            <p className="mt-2 text-sm text-muted">{on === "computer" ? "Install this free app on your phone. It shows a new 6-digit code every 30 seconds." : "Install this free app, then come back to this page. It shows a new 6-digit code every 30 seconds."}</p>
            <div className="mt-5 grid gap-3">
              {stores.map((a) => (
                <a key={a.name} href={a.url} target="_blank" rel="noopener noreferrer" className="look-opt flex items-center gap-4 p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-accent"><Smartphone size={21} aria-hidden /></span>
                  <span className="min-w-0 flex-1"><strong className="block">{a.name}</strong><span className="text-sm text-muted">{a.note}</span></span>
                  <Download size={18} className="text-muted" aria-hidden />
                </a>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted">Already use another authenticator app, such as Microsoft Authenticator, Authy or Apple Passwords? It works too.</p>
            <button type="button" onClick={link} disabled={busy} className="btn-primary mt-5 h-12 w-full text-[15px]">{busy ? <><span className="spinner" aria-hidden /> Please wait…</> : <>I have the app <ArrowRight size={17} aria-hidden /></>}</button>
            <button type="button" onClick={onClose} className="mt-4 w-full text-sm text-muted hover:underline">Not now</button>
          </div>
        )}

        {step === 1 && setup && (
          <div className="swap">
            <h2 className="text-2xl font-bold tracking-tight">Link it to Mylance</h2>
            {on === "computer" ? (
              <>
                <p className="mt-2 text-sm text-muted">In the app, tap <strong className="text-fg">+</strong>, choose <strong className="text-fg">Scan a QR code</strong> and point your phone here.</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={setup.qr} alt="QR code for your authenticator app" width={184} height={184} className="mx-auto my-5 rounded-2xl bg-white p-2 ring-1 ring-line" />
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted">One tap adds Mylance to your authenticator app. Then come back here and type the code it shows.</p>
                <a href={setup.uri} className="btn-secondary mt-4 h-12 w-full"><Smartphone size={17} aria-hidden /> Open my authenticator app</a>
              </>
            )}
            <details className="mb-5 mt-4 text-sm">
              <summary className="cursor-pointer text-accent">{on === "computer" ? "Can't scan it?" : "Nothing opens?"}</summary>
              <p className="mt-2 text-muted">In the app, tap <strong className="text-fg">+</strong>, choose <strong className="text-fg">Enter a setup key</strong>, name it Mylance and paste this key:</p>
              <div className="mt-2 flex items-center gap-2"><code className="copyable min-w-0 flex-1 break-all rounded-xl bg-(--tint) p-3">{setup.secret}</code><button type="button" aria-label="Copy the key" onClick={() => copy(setup.secret, "Key copied.")} className="btn-secondary px-3"><Copy size={16} aria-hidden /></button></div>
            </details>
            <CodeForm label="The 6-digit code it shows" button="Turn on two-step login" check={(c) => confirmTwoStep(c, setup.factorId)} onDone={makeCodes} />
            <button type="button" onClick={onClose} className="mt-4 w-full text-sm text-muted hover:underline">Cancel</button>
          </div>
        )}

        {step === 2 && (
          <div className="swap">
            <h2 className="text-2xl font-bold tracking-tight">Save your recovery codes</h2>
            <p className="mt-2 text-sm text-muted">If you lose your phone, any one of these codes lets you back in. Without them, you could be locked out.</p>
            {set ? (
              <>
                <ul className="copyable mt-5 grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl bg-(--tint) p-4 text-center font-mono text-[13px] font-semibold sm:text-sm">{set.codes.map((c) => <li key={c}>{c}</li>)}</ul>
                <p className="mt-3 flex gap-2 text-xs text-muted">{set.emailed ? <><Check size={15} className="shrink-0 text-success" aria-hidden /><span>Also sent by Mylance to <span className="copyable">{email}</span></span></> : <><TriangleAlert size={15} className="shrink-0 text-warning" aria-hidden />We could not email them, so the download is your only copy.</>}</p>
                <div className="mt-5 flex gap-2">
                  <button type="button" onClick={download} className={`${saved ? "btn-secondary" : "btn-primary"} h-12 flex-1 text-[15px]`}>{saved ? <Check size={17} aria-hidden /> : <Download size={17} aria-hidden />}{saved ? "Downloaded" : "Download my codes"}</button>
                  <button type="button" aria-label="Copy the codes" onClick={() => copy(set.codes.join("\n"), "Codes copied.")} className="btn-secondary h-12 px-4"><Copy size={17} aria-hidden /></button>
                </div>
                <button type="button" onClick={onClose} disabled={!saved} className={`${saved ? "btn-primary" : "btn-secondary"} mt-3 h-12 w-full text-[15px]`}>Done</button>
                {!saved && <p className="mt-2 text-center text-xs text-muted">Download your codes to finish.</p>}
              </>
            ) : failed || (codesOnly && !busy) ? (
              <>
                {failed && <p className="mt-4 text-sm text-warning">Your codes are not ready yet. Two-step login is on, so please try again now.</p>}
                <button type="button" onClick={makeCodes} className="btn-primary mt-5 h-12 w-full text-[15px]">{failed ? "Try again" : "Make my codes"}</button>
                <button type="button" onClick={onClose} className="mt-4 w-full text-sm text-muted hover:underline">Later</button>
              </>
            ) : <p className="mt-6 flex items-center justify-center gap-3 text-sm text-muted"><span className="spinner" aria-hidden /> Making your codes…</p>}
          </div>
        )}
      </AuthShell>
    </Cover>
  );
}

export function TwoStepSettings() {
  const { user } = useSession();
  const toast = useResult();
  const [state, setState] = useState<"loading" | "off" | "on">("loading");
  const [codes, setCodes] = useState<{ made: boolean; saved: boolean } | null>(null);
  const [open, setOpen] = useState<"setup" | "codes" | null>(null);
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  // Coming from a recovery code: open the setup straight away, until it is closed.
  const asked = useQueryParam("two-step") === "setup";
  const [closed, setClosed] = useState(false);
  const id = user?.id;
  useEffect(() => {
    if (!LIVE || !id) return;
    let live = true;
    void twoStepState().then(async (s) => {
      const r = s === "passed" ? await recoveryStatus() : null;
      if (!live) return;
      setState(s === "off" ? "off" : "on");
      setCodes(r?.ok ? r.data : null);
    });
    return () => { live = false; };
  }, [id, round]);
  if (!LIVE || !user) return null;

  const close = () => { setOpen(null); setClosed(true); setRound((n) => n + 1); };
  const stop = async () => {
    if (!confirm("Turn off two-step login? Your password alone will open your account, and your recovery codes stop working.")) return;
    setBusy(true);
    if (await toast(stopTwoStep(), "Two-step login is off.")) { setState("off"); setCodes(null); }
    setBusy(false);
  };
  const showing = open ?? (asked && !closed && state === "off" ? "setup" : null);

  return (
    <section id="two-step" className="card mt-6 space-y-4 p-6">
      <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-accent" aria-hidden /> Two-step login {state === "on" && <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs text-success">On</span>}</h2>
      {state === "on" ? (
        <>
          <p className="text-sm text-muted">Logging in needs your password and a code from your authenticator app.</p>
          {codes && !codes.saved && <p className="flex gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"><TriangleAlert size={17} className="mt-0.5 shrink-0 text-warning" aria-hidden />You have not downloaded your recovery codes. If you lose your phone, you could be locked out.</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => setOpen("codes")} className={codes && !codes.saved ? "btn-primary" : "btn-secondary"}><KeyRound size={16} aria-hidden /> Get new recovery codes</button>
            <button type="button" disabled={busy} onClick={() => setOpen("setup")} className="btn-secondary"><Smartphone size={16} aria-hidden /> Use a new phone</button>
            <button type="button" disabled={busy} onClick={stop} className="btn-secondary">Turn off</button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Add a code from your phone when you log in, so a stolen password is not enough to open your account.</p>
          <button type="button" disabled={busy || state === "loading"} onClick={() => setOpen("setup")} className="btn-primary">Set up two-step login</button>
        </>
      )}
      {showing && <Setup email={user.email} codesOnly={showing === "codes"} onClose={close} />}
    </section>
  );
}
