"use client";

import { LIVE, safeNext } from "./backend";
import * as demo from "./demo/actions";
import * as demo2 from "./demo/two-step";
import type { Res } from "./demo/actions";
import type { User } from "./demo/store";
import { supabase } from "./supabase/browser";
import { CLIENT } from "./demo/preview-seed";
import { mutate } from "./demo/store";
import { refreshLiveUser } from "./live/session";

/**
 * Account actions for the whole site. With Supabase connected they use Supabase Auth;
 * otherwise they fall back to the browser-only preview layer.
 */
export type Role = "client" | "freelancer" | "both";
export type SignUpResult = { needsEmailConfirmation: boolean };

const ok = <T,>(data: T): Res<T> => ({ ok: true, data });
const fail = (error: string): Res<never> => ({ ok: false, error });

/** Supabase's messages, in the words the rest of the site uses. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first: open the link we sent you.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists.";
  if (m.includes("password should be") || m.includes("weak")) return `Choose a stronger password (at least ${MIN_PASSWORD} characters).`;
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("same password") || m.includes("different from the old")) return "Choose a password different from your current one.";
  return message || "Something went wrong. Please try again.";
}

export const MIN_PASSWORD = 10;

/**
 * Refuses passwords that are too short or already public in known data leaks. Only the first five
 * characters of the password's SHA-1 fingerprint leave the browser. If the check cannot run, it is skipped.
 */
async function weakPassword(password: string): Promise<string | null> {
  if (password.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`;
  if (!LIVE) return null;
  try {
    const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password));
    const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const r = await fetch(`/api/password-check?prefix=${hash.slice(0, 5)}`);
    if (r.ok && (await r.text()).split("\n").some((line) => line.startsWith(hash.slice(5) + ":"))) return "This password has appeared in a data leak, so attackers try it first. Please choose another one.";
  } catch { /* offline or blocked: do not stop the person */ }
  return null;
}

const callback = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

export async function signUp(i: { name: string; email: string; password: string; role: Role; next?: string }): Promise<Res<SignUpResult>> {
  const name = i.name.trim();
  const email = i.email.trim().toLowerCase();
  if (!name) return fail("Enter your name.");
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email.");
  const weak = await weakPassword(i.password);
  if (weak) return fail(weak);
  if (!LIVE) {
    const r = demo.signUp({ name, email, password: i.password, role: i.role });
    return r.ok ? ok({ needsEmailConfirmation: false }) : r;
  }
  const { data, error } = await supabase().auth.signUp({
    email,
    password: i.password,
    options: { data: { name, role: i.role }, emailRedirectTo: callback(safeNext(i.next, "/onboarding")) },
  });
  if (error) return fail(friendly(error.message));
  // With "Confirm email" on in Supabase, no session exists until the link is opened.
  // An address that is already registered comes back with no identities: say so plainly.
  if (data.user && data.user.identities?.length === 0) return fail("An account with this email already exists.");
  return ok({ needsEmailConfirmation: !data.session });
}

export async function logIn(email: string, password: string): Promise<Res<undefined>> {
  // PREVIEW: any email and password open Emma's example account.
  if (!LIVE) { void demo; demo2.loggedIn(); mutate((d) => { d.sessionUserId = CLIENT; }); return ok(undefined); }
  const { error } = await supabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  return error ? fail(friendly(error.message)) : ok(undefined);
}

export async function logOut(): Promise<Res<undefined>> {
  if (!LIVE) { const r = demo.logOut(); return r.ok ? ok(undefined) : r; }
  const { error } = await supabase().auth.signOut();
  return error ? fail(friendly(error.message)) : ok(undefined);
}

/** In preview mode the reset link is returned (no email is sent); with Supabase, an email goes out. */
export async function requestPasswordReset(email: string): Promise<Res<string | null>> {
  const e = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(e)) return fail("Enter a valid email.");
  if (!LIVE) return demo.requestPasswordReset(e);
  const { error } = await supabase().auth.resetPasswordForEmail(e, { redirectTo: callback("/reset-password") });
  // Same answer whether or not the address has an account, so nobody can probe for accounts.
  if (error && !/not found|no user/i.test(error.message)) return fail(friendly(error.message));
  return ok(null);
}

/** Preview mode needs the token from the link; with Supabase the link already signed the person in. */
export async function resetPassword(token: string, password: string): Promise<Res<undefined>> {
  const weak = await weakPassword(password);
  if (weak) return fail(weak);
  if (!LIVE) { const r = demo.resetPassword(token, password); return r.ok ? ok(undefined) : r; }
  const { data } = await supabase().auth.getUser();
  if (!data.user) return fail("This reset link has expired. Request a new one.");
  const { error } = await supabase().auth.updateUser({ password });
  if (error) return fail(friendly(error.message));
  // Whoever knew the old password may still be signed in somewhere.
  await supabase().auth.signOut({ scope: "others" });
  await refreshLiveUser();
  return ok(undefined);
}

export async function resendConfirmation(email: string): Promise<Res<undefined>> {
  if (!LIVE) return ok(undefined);
  const { error } = await supabase().auth.resend({ type: "signup", email: email.trim().toLowerCase(), options: { emailRedirectTo: callback("/onboarding") } });
  return error ? fail(friendly(error.message)) : ok(undefined);
}

export type ProfileInput = Partial<Pick<User, "name" | "username" | "country" | "headline" | "bio" | "skills" | "languages" | "level" | "timezone" | "available" | "isClient" | "isFreelancer" | "avatarUrl" | "emailNotifications" | "workCategories">>;

export async function updateProfile(p: ProfileInput): Promise<Res<undefined>> {
  if (!LIVE) { const { avatarUrl: _a, emailNotifications: _e, ...rest } = p; void _a; void _e; const r = demo.updateProfile(rest); return r.ok ? ok(undefined) : r; }
  if (p.username !== undefined && !/^[a-z0-9_]{3,30}$/.test(p.username)) return fail("Username: 3–30 characters, a–z, 0–9 and underscore.");
  if (p.name !== undefined && !p.name.trim()) return fail("Name is required.");
  if (p.bio && p.bio.length > 2000) return fail("Biography is too long.");
  if (p.country && !/^[A-Z]{2}$/.test(p.country)) return fail("Country: use the 2-letter code, for example IN or FR.");
  const { data } = await supabase().auth.getUser();
  if (!data.user) return fail("Please log in first.");
  const row: Record<string, unknown> = {};
  if (p.name !== undefined) row.display_name = p.name.trim().slice(0, 80);
  if (p.username !== undefined) row.username = p.username;
  if (p.country !== undefined) row.country = p.country;
  if (p.headline !== undefined) row.headline = p.headline.slice(0, 120);
  if (p.bio !== undefined) row.bio = p.bio;
  if (p.skills !== undefined) row.skills = p.skills.slice(0, 30);
  if (p.languages !== undefined) row.languages = p.languages.slice(0, 20);
  if (p.level !== undefined) row.level = p.level;
  if (p.timezone !== undefined) row.timezone = p.timezone;
  if (p.available !== undefined) row.available = p.available;
  if (p.isClient !== undefined) row.is_client = p.isClient;
  if (p.isFreelancer !== undefined) row.is_freelancer = p.isFreelancer;
  if (p.avatarUrl !== undefined) row.avatar_url = p.avatarUrl;
  if (p.emailNotifications !== undefined) row.email_notifications = p.emailNotifications;
  if (p.workCategories !== undefined) row.work_categories = p.workCategories;
  const { error } = await supabase().from("profiles").update(row).eq("id", data.user.id);
  if (error) return fail(error.code === "23505" ? "That username is taken." : friendly(error.message));
  await refreshLiveUser();
  return ok(undefined);
}

export async function deleteAccount(): Promise<Res<undefined>> {
  if (!LIVE) { const r = demo.deleteAccount(); return r.ok ? ok(undefined) : r; }
  const res = await fetch("/api/account", { method: "DELETE" });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) return fail(body.error ?? "Could not delete the account. Please contact us.");
  await supabase().auth.signOut();
  return ok(undefined);
}

// ---------- two-step login (codes from an authenticator app) ----------
export interface TwoStepSetup { factorId: string; qr: string; secret: string; uri: string }
export interface RecoveryCodes { codes: string[]; emailed: boolean }

/** "needed" when this account has two-step login on and this session has not passed it yet. */
export async function twoStepState(): Promise<"off" | "needed" | "passed"> {
  if (!LIVE) return demo2.state();
  const { data } = await supabase().auth.mfa.getAuthenticatorAssuranceLevel();
  if (!data || data.nextLevel !== "aal2") return "off";
  return data.currentLevel === "aal2" ? "passed" : "needed";
}

/** Also used to move to a new phone: the old one keeps working until the new one is confirmed. */
export async function startTwoStep(): Promise<Res<TwoStepSetup>> {
  if (!LIVE) return ok(demo2.DEMO_SETUP);
  const mfa = supabase().auth.mfa;
  const { data: list, error: listError } = await mfa.listFactors();
  if (listError) return fail(friendly(listError.message));
  // Clear setups that were started but never finished.
  for (const f of list.all) if (f.status === "unverified") await mfa.unenroll({ factorId: f.id });
  // Names must differ while an old phone is still linked.
  const { data, error } = await mfa.enroll({ factorType: "totp", issuer: "Mylance", friendlyName: `Authenticator app ${new Date().toISOString()}` });
  if (error) return fail(friendly(error.message));
  return ok({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri });
}

/** Checks a 6-digit code; on success the session counts as fully signed in. With factorId, that phone becomes the only one. */
export async function confirmTwoStep(code: string, factorId?: string): Promise<Res<undefined>> {
  if (!LIVE) return demo2.confirm(code);
  const digits = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(digits)) return fail("Enter the 6-digit code from your app.");
  const mfa = supabase().auth.mfa;
  const { data: list } = await mfa.listFactors();
  const id = factorId ?? list?.totp[0]?.id;
  if (!id) return fail("Two-step login is not set up on this account.");
  const { error } = await mfa.challengeAndVerify({ factorId: id, code: digits });
  if (error) return fail(/invalid|expired/i.test(error.message) ? "That code is not right. Wait for the next one and try again." : friendly(error.message));
  if (factorId)
    for (const f of list?.totp ?? []) if (f.id !== factorId) {
      const r = await mfa.unenroll({ factorId: f.id });
      if (r.error) return fail("Your new phone works, but the old one could not be removed. Turn two-step login off and on again.");
    }
  return ok(undefined);
}

async function recovery<T>(body?: { action: "new" | "saved" | "use" | "off"; code?: string }): Promise<Res<T>> {
  const res = await fetch("/api/two-step", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined).catch(() => null);
  const data = (await res?.json().catch(() => null)) as (T & { error?: string }) | null;
  return res?.ok && data ? ok(data) : fail(data?.error ?? "Something went wrong. Please try again.");
}

export const recoveryStatus = async (): Promise<Res<{ made: boolean; saved: boolean }>> => LIVE ? recovery<{ made: boolean; saved: boolean }>() : demo2.status();
/** A fresh set, emailed too. The old set stops working. */
export const newRecoveryCodes = async (): Promise<Res<RecoveryCodes>> => LIVE ? recovery<RecoveryCodes>({ action: "new" }) : demo2.make();
export const recoveryCodesSaved = async (): Promise<Res<{ ok: true }>> => LIVE ? recovery<{ ok: true }>({ action: "saved" }) : demo2.saved();

/** The way in without the phone. It switches two-step login off, so the person can link a new phone. */
export async function enterRecoveryCode(code: string): Promise<Res<undefined>> {
  if (!LIVE) return demo2.use(code);
  const r = await recovery<{ ok: true }>({ action: "use", code });
  if (!r.ok) return r;
  await supabase().auth.refreshSession();
  return ok(undefined);
}

export async function stopTwoStep(): Promise<Res<undefined>> {
  if (!LIVE) return demo2.off();
  const mfa = supabase().auth.mfa;
  const { data, error } = await mfa.listFactors();
  if (error) return fail(friendly(error.message));
  for (const f of data.totp) {
    const r = await mfa.unenroll({ factorId: f.id });
    if (r.error) return fail(friendly(r.error.message));
  }
  await supabase().auth.refreshSession();
  await recovery({ action: "off" });
  return ok(undefined);
}
