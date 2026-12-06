"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { logIn, resendConfirmation, signUp, type Role } from "@/lib/auth";
import { safeNext } from "@/lib/backend";
import { useSession } from "@/lib/demo/store";
import { useQueryParam } from "@/lib/use-query";
import { useResult } from "./toast";

const nextParam = () => new URLSearchParams(location.search).get("next");

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const router = useRouter();
  const toast = useResult();
  const { user, ready } = useSession();
  const urlRole = useQueryParam("role");
  const linkState = useQueryParam("link");
  const [roleSel, setRole] = useState<Role | null>(null);
  const role = roleSel ?? (urlRole === "freelancer" ? "freelancer" : "client");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const dest = useRef<string | null>(null);

  useEffect(() => {
    if (ready && user) router.replace(dest.current ?? safeNext(nextParam()));
  }, [ready, user, router]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    setBusy(true);
    try {
      if (signup) {
        dest.current = safeNext(nextParam(), "/onboarding");
        const r = await signUp({ name: String(f.get("name")), email, password, role, next: dest.current });
        if (r.ok && r.data.needsEmailConfirmation) setSentTo(email.trim().toLowerCase());
        else toast(r, "Account created.");
      } else {
        toast(await logIn(email, password), "Welcome back.");
      }
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) return <CheckEmail email={sentTo} />;

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight"><span className="text-gradient">{signup ? "Create your account" : "Log in"}</span></h1>
      {linkState === "expired" && (
        <p className="mt-4 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">That link has expired or was already used. Log in, or request a new link.</p>
      )}
      <form onSubmit={submit} className="card mt-6 space-y-4 p-6">
        {signup && (
          <>
            <div>
              <label htmlFor="name" className="label">Display name</label>
              <input id="name" name="name" className="input" autoComplete="name" maxLength={80} required />
            </div>
            <fieldset>
              <legend className="label">I want to</legend>
              <div className="grid grid-cols-3 gap-3">
                {([["client", "Hire talent"], ["freelancer", "Offer services"], ["both", "Both"]] as const).map(([v, t]) => (
                  <label key={v} className="card flex cursor-pointer items-center gap-2 p-3 text-sm has-[:checked]:border-primary">
                    <input type="radio" name="role" value={v} checked={role === v} onChange={() => setRole(v)} /> {t}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" name="password" type="password" minLength={8} className="input" autoComplete={signup ? "new-password" : "current-password"} required />
        </div>
        {!signup && <Link href="/forgot-password" className="block text-sm text-accent hover:underline">Forgot your password?</Link>}
        <button type="submit" disabled={busy} aria-busy={busy} className="btn-primary w-full">
          {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-muted">
        {signup ? "Already have an account? " : "New to Mylance? "}
        <Link href={signup ? "/login" : "/signup"} className="text-accent hover:underline">{signup ? "Log in" : "Sign up"}</Link>
      </p>
    </div>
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
    <div className="mx-auto flex max-w-md flex-col px-4 py-14">
      <div className="card flex flex-col items-center p-8 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-primary/30 to-primary/5 text-accent ring-1 ring-accent/30"><MailCheck size={26} aria-hidden /></span>
        <h1 className="mt-5 text-2xl font-bold">Check your email</h1>
        <p className="mt-3 text-sm text-muted">We sent a confirmation link to <strong className="text-fg">{email}</strong>. Open it to activate your account; it signs you in and takes you to your profile setup.</p>
        <p className="mt-4 text-xs text-muted">Nothing after a few minutes? Check your spam folder, or send it again.</p>
        <button type="button" onClick={resend} disabled={busy} className="btn-secondary mt-5">{busy ? "Sending…" : "Send the link again"}</button>
      </div>
    </div>
  );
}
