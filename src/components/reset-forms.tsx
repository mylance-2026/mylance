"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { MIN_PASSWORD, requestPasswordReset, resetPassword } from "@/lib/auth";
import { LIVE } from "@/lib/backend";
import { DEMO, useSession } from "@/lib/demo/store";
import { EARLY_HOME, OPENING_SOON } from "@/lib/opening";
import { useQueryParam } from "@/lib/use-query";
import { Field, NotConnected } from "./ui";
import { useResult } from "./toast";

const ENABLED = LIVE || DEMO;

export function ForgotForm() {
  const toast = useResult();
  const [link, setLink] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const r = await requestPasswordReset(String(new FormData(e.currentTarget).get("email")));
    setBusy(false);
    if (!toast(r)) return;
    setSent(true);
    const token = (r as { data: string | null }).data;
    setLink(token ? `/reset-password?token=${token}` : null);
  };
  return (
    <form onSubmit={submit} className="liquid-glass pop-in mt-6 space-y-4 p-6 sm:p-8">
      <Field id="email" label="Email"><input id="email" name="email" type="email" required autoComplete="email" className="input" /></Field>
      <button type="submit" disabled={!ENABLED || busy} className="btn-primary w-full">{busy ? "Sending…" : "Send reset link"}</button>
      {!ENABLED && <NotConnected>Email is not configured yet.</NotConnected>}
      {sent && (
        <div className="rounded-2xl border border-line p-4 text-sm text-muted">
          <p>If that email has an account, we sent a link to reset the password. It works once and expires after an hour.</p>
          {DEMO && link && <p className="mt-2">Local preview sends no email, so use this link: <Link href={link} className="text-accent underline">Reset password</Link></p>}
        </div>
      )}
    </form>
  );
}

export function ResetForm() {
  const toast = useResult();
  const token = useQueryParam("token");
  const { user, ready } = useSession();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("pw"));
    if (pw !== String(f.get("pw2"))) return toast({ ok: false, error: "Passwords do not match." });
    setBusy(true);
    const r = await resetPassword(token ?? "", pw);
    setBusy(false);
    if (toast(r, "Password updated.")) setDone(true);
  };
  if (done) return <div className="liquid-glass pop-in mt-6 p-6 text-sm">Your password was updated. <Link href={!LIVE ? "/login" : OPENING_SOON ? EARLY_HOME : "/dashboard"} className="text-accent underline">{!LIVE ? "Log in" : OPENING_SOON ? "Go to your account" : "Go to your dashboard"}</Link></div>;
  // With Supabase, the email link signs the person in before they land here.
  if (LIVE && ready && !user)
    return <div className="liquid-glass pop-in mt-6 p-6 text-sm text-muted">This reset link has expired or was already used. <Link href="/forgot-password" className="text-accent underline">Request a new one</Link>.</div>;
  return (
    <form onSubmit={submit} className="liquid-glass pop-in mt-6 space-y-4 p-6 sm:p-8">
      <Field id="pw" label="New password" hint={`At least ${MIN_PASSWORD} characters.`}><input id="pw" name="pw" type="password" minLength={MIN_PASSWORD} required autoComplete="new-password" className="input" /></Field>
      <Field id="pw2" label="Confirm password"><input id="pw2" name="pw2" type="password" minLength={MIN_PASSWORD} required autoComplete="new-password" className="input" /></Field>
      <button type="submit" disabled={!ENABLED || busy || (LIVE && !ready)} className="btn-primary w-full">{busy ? "Saving…" : "Update password"}</button>
      {!ENABLED && <NotConnected>Authentication is not connected yet.</NotConnected>}
    </form>
  );
}
