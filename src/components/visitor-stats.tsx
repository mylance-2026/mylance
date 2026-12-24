"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { COUNTED_HOST, isCounted, NO_STATS_KEY } from "@/lib/domain/stats";
import { useSession } from "@/lib/demo/store";

/** Real use of a mouse, finger or keyboard. Scrolling is left out: scripts scroll too. */
const SIGNS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

// Kept in memory only, for as long as this page load lasts.
let person = false;
let visitCounted = false;
let from: { referrer: string; utm: string } | null = null;

function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl || nav.doNotTrack === "1") return true;
  try { return localStorage.getItem(NO_STATS_KEY) === "1"; } catch { return false; }
}

/** A visit starts when someone arrives from outside, not on a reload, "back", or a link inside the site. */
function startsVisit(): boolean {
  if (visitCounted) return false;
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (nav && nav.type !== "navigate") return false;
  try { return new URL(document.referrer).hostname !== location.hostname; } catch { return true; }
}

function send(path: string, kind: "person" | "unsure" | "bot") {
  from ??= { referrer: document.referrer, utm: new URLSearchParams(location.search).get("utm_source") ?? "" };
  const visit = startsVisit();
  visitCounted = true;
  navigator.sendBeacon?.("/api/stats", JSON.stringify({ path, ...from, kind, visit }));
}

/**
 * Counts page views without cookies: a view is a "person" once the visitor moves, taps or types,
 * and "unsure" when they leave without doing so. Admins are not counted.
 */
function Counter() {
  const path = usePathname();
  const { user } = useSession();
  const admin = useRef(false);
  useEffect(() => { admin.current = Boolean(user?.isAdmin); }, [user]);

  useEffect(() => {
    if (location.hostname !== COUNTED_HOST || !isCounted(path) || optedOut()) return;
    let sent = false;
    const count = (kind: "person" | "unsure" | "bot") => {
      if (sent || admin.current) return;
      sent = true;
      send(path, kind);
    };
    if (navigator.webdriver) { count("bot"); return; }
    const onSign = (e: Event) => { if (e.isTrusted) { person = true; count("person"); } };
    const onHide = () => { if (document.visibilityState === "hidden") count("unsure"); };
    // A short wait, so a page that only redirects is not counted, and the sign-in is known.
    const timer = setTimeout(() => {
      if (person) count("person");
      SIGNS.forEach((s) => window.addEventListener(s, onSign, { passive: true }));
    }, 1000);
    const onLeave = () => count("unsure");
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => {
      clearTimeout(timer);
      SIGNS.forEach((s) => window.removeEventListener(s, onSign));
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [path]);
  return null;
}

export function VisitorStats() {
  return <Suspense fallback={null}><Counter /></Suspense>;
}

/** On the privacy page: lets a visitor switch the counting off in this browser. */
export function StatsOptOut() {
  const [off, setOff] = useState<boolean | null>(null);
  // Read after mount: the page is prerendered and cannot know this browser's choice.
  useEffect(() => { const id = setTimeout(() => setOff(optedOut())); return () => clearTimeout(id); }, []);
  const toggle = () => {
    try {
      if (off) localStorage.removeItem(NO_STATS_KEY); else localStorage.setItem(NO_STATS_KEY, "1");
    } catch { /* storage blocked: nothing to remember */ }
    setOff(optedOut());
  };
  return (
    <span className="mb-4 flex flex-wrap items-center gap-3">
      <button type="button" className="btn-secondary" onClick={toggle} disabled={off === null}>{off ? "Count my visits again" : "Do not count my visits"}</button>
      <span className="text-sm" aria-live="polite">{off ? "Your visits in this browser are not counted." : ""}</span>
    </span>
  );
}
