"use client";

import { LIVE, safeNext } from "./backend";
import * as demo from "./demo/actions";
import type { Res } from "./demo/actions";
import type { User } from "./demo/store";
import { supabase } from "./supabase/browser";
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
  if (m.includes("password should be") || m.includes("weak")) return "Choose a stronger password (at least 8 characters).";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("same password") || m.includes("different from the old")) return "Choose a password different from your current one.";
  return message || "Something went wrong. Please try again.";
}

const callback = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

export async function signUp(i: { name: string; email: string; password: string; role: Role; next?: string }): Promise<Res<SignUpResult>> {
  const name = i.name.trim();
  const email = i.email.trim().toLowerCase();
  if (!name) return fail("Enter your name.");
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email.");
  if (i.password.length < 8) return fail("Password must be at least 8 characters.");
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
  if (!LIVE) { const r = demo.logIn(email, password); return r.ok ? ok(undefined) : r; }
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
  if (password.length < 8) return fail("Password must be at least 8 characters.");
  if (!LIVE) { const r = demo.resetPassword(token, password); return r.ok ? ok(undefined) : r; }
  const { data } = await supabase().auth.getUser();
  if (!data.user) return fail("This reset link has expired. Request a new one.");
  const { error } = await supabase().auth.updateUser({ password });
  if (error) return fail(friendly(error.message));
  await refreshLiveUser();
  return ok(undefined);
}

export async function resendConfirmation(email: string): Promise<Res<undefined>> {
  if (!LIVE) return ok(undefined);
  const { error } = await supabase().auth.resend({ type: "signup", email: email.trim().toLowerCase(), options: { emailRedirectTo: callback("/onboarding") } });
  return error ? fail(friendly(error.message)) : ok(undefined);
}

export type ProfileInput = Partial<Pick<User, "name" | "username" | "country" | "headline" | "bio" | "skills" | "languages" | "level" | "timezone" | "available" | "isClient" | "isFreelancer" | "avatarUrl" | "emailNotifications">>;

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
