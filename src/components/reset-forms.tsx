"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Lock, Mail } from "lucide-react";
import { MIN_PASSWORD, requestPasswordReset, resetPassword } from "@/lib/auth";
import { LIVE } from "@/lib/backend";
import { DEMO, useSession } from "@/lib/demo/store";
import { useQueryParam } from "@/lib/use-query";
import { NotConnected } from "./ui";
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
    <form onSubmit={submit} className="mt-5 space-y-4">
      <div className="glass-field"><Mail size={18} className="field-icon" aria-hidden /><input id="email" name="email" type="email" placeholder=" " required autoComplete="email" /><label htmlFor="email">Email</label></div>
      <button type="submit" disabled={!ENABLED || busy} className="btn-primary h-12 w-full">{busy ? "Sending…" : "Send reset link"}</button>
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
  if (done) return <div className="mt-5 text-sm">Your password was updated. <Link href={LIVE ? "/dashboard" : "/login"} className="text-accent underline">{LIVE ? "Go to your dashboard" : "Log in"}</Link></div>;
  // With Supabase, the email link signs the person in before they land here.
  if (LIVE && ready && !user)
    return <div className="mt-5 text-sm text-muted">This reset link has expired or was already used. <Link href="/forgot-password" className="text-accent underline">Request a new one</Link>.</div>;
  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <div className="glass-field"><Lock size={18} className="field-icon" aria-hidden /><input id="pw" name="pw" type="password" placeholder=" " minLength={MIN_PASSWORD} required autoComplete="new-password" /><label htmlFor="pw">New password</label></div>
      <p className="!mt-2 px-1 text-xs text-muted">At least {MIN_PASSWORD} characters.</p>
      <div className="glass-field"><Lock size={18} className="field-icon" aria-hidden /><input id="pw2" name="pw2" type="password" placeholder=" " minLength={MIN_PASSWORD} required autoComplete="new-password" /><label htmlFor="pw2">Confirm password</label></div>
      <button type="submit" disabled={!ENABLED || busy || (LIVE && !ready)} className="btn-primary h-12 w-full">{busy ? "Saving…" : "Update password"}</button>
      {!ENABLED && <NotConnected>Authentication is not connected yet.</NotConnected>}
    </form>
  );
}
