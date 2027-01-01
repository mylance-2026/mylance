"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail, MailCheck, User } from "lucide-react";
import { logIn, MIN_PASSWORD, resendConfirmation, signUp, type Role } from "@/lib/auth";
import { safeNext } from "@/lib/backend";
import { useSession } from "@/lib/demo/store";
import { useQueryParam } from "@/lib/use-query";
import { AuthShell } from "./auth-shell";
import { useResult } from "./toast";

const nextParam = () => new URLSearchParams(location.search).get("next");
type Mode = "login" | "signup";

function strength(pw: string) {
  let s = 0;
  if (pw.length < MIN_PASSWORD) return 0;
  s++;
  if (pw.length >= 14) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}
const STRENGTH = [
  { label: "Too short", color: "#ef4444" },
  { label: "Weak", color: "#f97316" },
  { label: "Fair", color: "#f59e0b" },
  { label: "Good", color: "#60a5fa" },
  { label: "Strong", color: "#22c55e" },
];

const ROLES = [["client", "Hire talent"], ["freelancer", "Offer services"], ["both", "Both"]] as const;

/** loginOnly: no way to sign up or reset a password from here (the owner's page while the site is closed). */
export function AuthForm({ mode: initial, loginOnly = false }: { mode: Mode; loginOnly?: boolean }) {
  const [mode, setMode] = useState<Mode>(initial);
  const signup = mode === "signup";
  const router = useRouter();
  const toast = useResult();
  const { user, ready } = useSession();
  const urlRole = useQueryParam("role");
  const linkState = useQueryParam("link");
  const [roleSel, setRole] = useState<Role | null>(null);
  const role = roleSel ?? (urlRole === "freelancer" ? "freelancer" : "client");
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [pw, setPw] = useState("");
  const [shake, setShake] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const dest = useRef<string | null>(null);

  useEffect(() => {
    if (ready && user) router.replace(dest.current ?? safeNext(nextParam()));
  }, [ready, user, router]);

  /** Switch between log in and sign up in place, keeping the address bar in step. */
  const switchTo = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    document.title = `${m === "signup" ? "Sign up" : "Log in"} | Mylance`;
    window.history.replaceState(null, "", `/${m}${location.search}`);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    setBusy(true);
    try {
      let okay: boolean;
      if (signup) {
        dest.current = safeNext(nextParam(), "/onboarding");
        const r = await signUp({ name: String(f.get("name")), email, password, role, next: dest.current });
        if (r.ok && r.data.needsEmailConfirmation) {
          setSentTo(email.trim().toLowerCase());
          okay = true;
        } else okay = toast(r, "Account created.");
      } else {
        okay = toast(await logIn(email, password), "Welcome back.");
      }
      if (!okay) setShake(true);
    } finally {
      setBusy(false);
    }
  };

  const score = strength(pw);
  const roleIndex = ROLES.findIndex(([v]) => v === role);

  return (
    <AuthShell
      title={signup ? "Start something worth doing." : "Welcome back."}
      text={signup ? "Find skilled people for your work, or find work for your skills." : "Your orders, messages and projects are where you left them."}
    >
      {sentTo ? <CheckEmail email={sentTo} /> : (
          <div className={shake ? "shake" : undefined} onAnimationEnd={(e) => { if (e.animationName === "shake") setShake(false); }}>
            <h2 key={mode} className="swap text-center text-2xl font-bold tracking-tight">{signup ? "Create your account" : "Log in to Mylance"}</h2>

            {!loginOnly && <div className="segmented mt-5" style={{ ["--n" as string]: 2, ["--i" as string]: signup ? 1 : 0 }} role="group" aria-label="Log in or sign up">
              <span className="segmented-thumb" aria-hidden />
              <button type="button" aria-pressed={!signup} onClick={() => switchTo("login")}>Log in</button>
              <button type="button" aria-pressed={signup} onClick={() => switchTo("signup")}>Sign up</button>
            </div>}

            {linkState === "expired" && (
              <p className="swap mt-4 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">That link has expired or was already used. Log in, or request a new link.</p>
            )}

            <form onSubmit={submit} className="mt-5">
              <div className={`collapse-y ${signup ? "is-open" : ""}`} aria-hidden={!signup}>
                <div>
                  <div className="space-y-4 pb-4">
                    <div className="glass-field">
                      <User size={18} className="field-icon" aria-hidden />
                      <input id="name" name="name" placeholder=" " autoComplete="name" maxLength={80} required={signup} disabled={!signup} />
                      <label htmlFor="name">Display name</label>
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">I want to</p>
                      <div className="segmented" role="radiogroup" aria-label="I want to" style={{ ["--n" as string]: 3, ["--i" as string]: roleIndex }}>
                        <span className="segmented-thumb" aria-hidden />
                        {ROLES.map(([v, t]) => (
                          <button key={v} type="button" role="radio" aria-checked={role === v} tabIndex={signup ? 0 : -1} onClick={() => setRole(v)} className="!px-2 !text-[13px]">{t}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="glass-field">
                  <Mail size={18} className="field-icon" aria-hidden />
                  <input id="email" name="email" type="email" placeholder=" " autoComplete="email" required />
                  <label htmlFor="email">Email</label>
                </div>
                <div>
                  <div className="glass-field">
                    <Lock size={18} className="field-icon" aria-hidden />
                    <input
                      id="password" name="password" type={showPw ? "text" : "password"} placeholder=" " minLength={signup ? MIN_PASSWORD : undefined} required
                      autoComplete={signup ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} className="!pr-12"
                    />
                    <label htmlFor="password">Password</label>
                    <button type="button" className="field-action" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? "Hide password" : "Show password"}>
                      {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <div className={`collapse-y ${signup && pw ? "is-open" : ""}`} aria-hidden={!(signup && pw)}>
                    <div>
                      <div className="flex items-center gap-3 px-1 pt-2.5">
                        <div className="strength-bar flex-1"><span style={{ width: `${Math.max(score, 0.4) * 25}%`, backgroundColor: STRENGTH[score].color }} /></div>
                        <span className="w-16 text-right text-xs text-muted" aria-live="polite">{STRENGTH[score].label}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {!loginOnly && <div className={`collapse-y ${!signup ? "is-open" : ""}`} aria-hidden={signup}>
                <div>
                  <div className="flex justify-end pt-3">
                    <Link href="/forgot-password" tabIndex={signup ? -1 : 0} className="text-sm text-accent transition-colors hover:text-fg">Forgot your password?</Link>
                  </div>
                </div>
              </div>}

              <button type="submit" disabled={busy} aria-busy={busy} className="btn-primary group mt-6 h-12 w-full text-[15px]">
                {busy ? <><span className="spinner" aria-hidden /> Please wait…</> : (
                  <>{signup ? "Create account" : "Log in"}<ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden /></>
                )}
              </button>

              <div className={`collapse-y ${signup ? "is-open" : ""}`} aria-hidden={!signup}>
                <div>
                  <p className="pt-4 text-center text-xs text-muted">
                    By creating an account you agree to the <Link href="/terms" tabIndex={signup ? 0 : -1} className="underline hover:text-fg">Terms</Link> and <Link href="/privacy" tabIndex={signup ? 0 : -1} className="underline hover:text-fg">Privacy Policy</Link>.
                  </p>
                </div>
              </div>
            </form>
          </div>
      )}
    </AuthShell>
  );
}

function CheckEmail({ email }: { email: string }) {
  const toast = useResult();
  const [busy, setBusy] = useState(false);
  const resend = async () => {
    setBusy(true);
    toast(await resendConfirmation(email), "We sent the link again.");
    setBusy(false);
  };
  return (
    <div className="swap flex flex-col items-center py-4 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 text-accent ring-1 ring-accent/25"><MailCheck size={28} aria-hidden /></span>
      <h2 className="mt-6 text-2xl font-bold tracking-tight">Check your email</h2>
      <p className="mt-3 text-sm text-muted">We sent a confirmation link to <strong className="copyable text-fg">{email}</strong>. Open it to activate your account; it signs you in and takes you to your profile setup.</p>
      <p className="mt-4 text-xs text-muted">Nothing after a few minutes? Check your spam folder, or send it again.</p>
      <button type="button" onClick={resend} disabled={busy} className="btn-secondary mt-6">{busy ? <><span className="spinner" aria-hidden /> Sending…</> : "Send the link again"}</button>
    </div>
  );
}
