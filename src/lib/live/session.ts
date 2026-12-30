"use client";

import { useSyncExternalStore } from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import type { User } from "../demo/store";
import { supabase } from "../supabase/browser";

/**
 * The signed-in person when the site runs on Supabase: their auth account plus their row in
 * `profiles`, shaped like the preview layer's User so every page keeps working unchanged.
 */
type State = { ready: boolean; user: User | null };

const SERVER: State = { ready: false, user: null };
let state: State = SERVER;
let started = false;
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach((f) => f()); };

interface ProfileRow {
  id: string; username: string; display_name: string; headline: string; bio: string; country: string;
  level: string; timezone: string; available: boolean; skills: string[]; languages: string[];
  is_client: boolean; is_freelancer: boolean; suspended: boolean; created_at: string;
}

async function loadUser(auth: AuthUser): Promise<User> {
  const sb = supabase();
  const [{ data: p }, { data: admin }, { data: news }] = await Promise.all([
    sb.from("profiles").select("*").eq("id", auth.id).maybeSingle<ProfileRow>(),
    sb.rpc("is_admin"),
    sb.from("news_consent").select("agreed").eq("user_id", auth.id).maybeSingle<{ agreed: boolean }>(),
  ]);
  const meta = (auth.user_metadata ?? {}) as { name?: string; role?: string };
  return {
    id: auth.id,
    email: auth.email ?? "",
    pw: "",
    name: p?.display_name ?? meta.name ?? auth.email?.split("@")[0] ?? "",
    username: p?.username ?? "",
    isClient: p?.is_client ?? meta.role !== "freelancer",
    isFreelancer: p?.is_freelancer ?? (meta.role === "freelancer" || meta.role === "both"),
    isAdmin: admin === true,
    suspended: p?.suspended ?? false,
    country: p?.country ?? "",
    headline: p?.headline ?? "",
    bio: p?.bio ?? "",
    skills: p?.skills ?? [],
    languages: p?.languages ?? [],
    level: p?.level ?? "intermediate",
    timezone: p?.timezone ?? "",
    available: p?.available ?? true,
    createdAt: p?.created_at ?? auth.created_at,
    portfolio: [],
    avatarUrl: (p as ProfileRow & { avatar_url?: string })?.avatar_url ?? "",
    emailNotifications: (p as ProfileRow & { email_notifications?: boolean })?.email_notifications ?? true,
    news: news?.agreed === true,
    workCategories: (p as ProfileRow & { work_categories?: string[] | null })?.work_categories ?? null,
  };
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  supabase().auth.onAuthStateChange((_event, session) => {
    // Supabase asks that no other Supabase call is awaited inside this callback.
    setTimeout(async () => {
      if (!session?.user) return set({ ready: true, user: null });
      try {
        set({ ready: true, user: await loadUser(session.user) });
      } catch {
        set({ ready: true, user: null });
      }
    }, 0);
  });
}

/** Reloads the profile after the person edits it. */
export async function refreshLiveUser() {
  const { data } = await supabase().auth.getUser();
  set({ ready: true, user: data.user ? await loadUser(data.user) : null });
}

export function useLiveSession(): State {
  start();
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => state, () => SERVER);
}
