"use client";

import { useEffect } from "react";
import { motionAllowed } from "@/lib/look";

const SELECTOR = "main .card, main .glass, main h2, main [data-reveal]";

/**
 * Content below the first screen glides in as it scrolls into view, a few items at a time.
 * Only items that start off-screen are animated, so nothing visible ever blinks, and new
 * content (another page, a loaded list) is picked up automatically.
 */
export function Reveal() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const main = document.getElementById("main");
    if (!main) return;
    const seen = new WeakSet<Element>();

    const io = new IntersectionObserver(
      (entries) => {
        // jumped past (End key, link to a section): show those at once, no animation
        entries.forEach((e) => {
          if (!e.isIntersecting && e.boundingClientRect.bottom <= 0) {
            e.target.classList.remove("reveal");
            io.unobserve(e.target);
          }
        });
        const shown = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
        shown.forEach((e, i) => {
          const el = e.target as HTMLElement;
          el.style.setProperty("--reveal-delay", `${Math.min(i, 6) * 70}ms`);
          el.classList.add("is-in");
          io.unobserve(el);
          const done = (ev: TransitionEvent) => {
            if (ev.target !== el || ev.propertyName !== "transform") return;
            el.removeEventListener("transitionend", done);
            el.classList.remove("reveal", "is-in");
            el.style.removeProperty("--reveal-delay");
          };
          el.addEventListener("transitionend", done);
        });
      },
      { rootMargin: "0px 0px 4% 0px", threshold: 0 },
    );

    const scan = () => {
      if (!motionAllowed()) return;
      const fold = window.innerHeight * 0.95;
      main.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.closest(".reveal") || el.classList.contains("animate-pulse") || el.closest("[data-no-reveal]")) return;
        if (el.getBoundingClientRect().top < fold) return; // already on screen: leave it alone
        el.classList.add("reveal");
        io.observe(el);
      });
    };

    let queued = 0;
    const mo = new MutationObserver(() => {
      if (!queued) queued = requestAnimationFrame(() => { queued = 0; scan(); });
    });
    requestAnimationFrame(scan);
    mo.observe(main, { childList: true, subtree: true });
    return () => { mo.disconnect(); io.disconnect(); if (queued) cancelAnimationFrame(queued); };
  }, []);
  return null;
}

/** Marks the page as scrolled (data-scrolled on <html>) so the top bar can firm up smoothly. */
export function ScrollState() {
  useEffect(() => {
    const root = document.documentElement;
    let on = false;
    let queued = 0;
    const update = () => {
      queued = 0;
      const next = window.scrollY > 16;
      if (next !== on) { on = next; root.toggleAttribute("data-scrolled", on); }
    };
    const onScroll = () => { if (!queued) queued = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (queued) cancelAnimationFrame(queued); };
  }, []);
  return null;
}
