"use client";

import { useEffect } from "react";
import { motionAllowed } from "@/lib/look";

const SELECTOR = ".btn, .btn-primary, .btn-secondary, .glossy-pill, [data-magnetic]";
/** Clickable cards: no movement, just a soft light that follows the cursor across them. */
const CARD = "a.card, .card-hover, details.card";

type Item = { x: number; y: number; g: number; gx: number; gy: number };

/**
 * Makes buttons feel smooth under the cursor: they lean gently toward it and a soft light follows it.
 * Everything is eased frame by frame, so movement never jumps. Off for touch screens and reduced motion.
 */
export function SmoothPointer() {
  useEffect(() => {
    if (matchMedia("(pointer: coarse)").matches) return;
    const items = new Map<HTMLElement, Item>();
    const cards = new Map<HTMLElement, { g: number; x: number; y: number }>();
    let hovered: HTMLElement | null = null;
    let hoveredCard: HTMLElement | null = null;
    let px = 0;
    let py = 0;
    let raf = 0;

    const tick = () => {
      raf = 0;
      for (const [el, it] of items) {
        const on = el === hovered && el.isConnected && !(el as HTMLButtonElement).disabled;
        const r = el.getBoundingClientRect();
        // centre without the offset we added ourselves
        const cx = r.left - it.x + r.width / 2;
        const cy = r.top - it.y + r.height / 2;
        const tx = on ? Math.max(-6, Math.min(6, (px - cx) * 0.16)) : 0;
        const ty = on ? Math.max(-4, Math.min(4, (py - cy) * 0.2)) - 1.5 : 0;
        it.x += (tx - it.x) * 0.16;
        it.y += (ty - it.y) * 0.16;
        it.g += ((on ? 1 : 0) - it.g) * 0.14;
        if (on) {
          it.gx += (px - (r.left - it.x) - it.gx) * 0.25;
          it.gy += (py - (r.top - it.y) - it.gy) * 0.25;
        }
        const settled = !on && Math.abs(it.x) < 0.05 && Math.abs(it.y) < 0.05 && it.g < 0.01;
        if (settled) {
          el.style.removeProperty("translate");
          el.style.removeProperty("--gl");
          items.delete(el);
          continue;
        }
        el.style.translate = `${it.x.toFixed(2)}px ${it.y.toFixed(2)}px`;
        el.style.setProperty("--gl", it.g.toFixed(3));
        el.style.setProperty("--gx", `${it.gx.toFixed(1)}px`);
        el.style.setProperty("--gy", `${it.gy.toFixed(1)}px`);
      }
      for (const [el, c] of cards) {
        const on = el === hoveredCard && el.isConnected;
        const r = el.getBoundingClientRect();
        c.g += ((on ? 1 : 0) - c.g) * 0.12;
        if (on) { c.x += (px - r.left - c.x) * 0.2; c.y += (py - r.top - c.y) * 0.2; }
        if (!on && c.g < 0.01) {
          el.style.removeProperty("--cl");
          cards.delete(el);
          continue;
        }
        el.style.setProperty("--cl", c.g.toFixed(3));
        el.style.setProperty("--cx", `${c.x.toFixed(1)}px`);
        el.style.setProperty("--cy", `${c.y.toFixed(1)}px`);
      }
      if (items.size || cards.size) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const onMove = (e: PointerEvent) => {
      if (!motionAllowed()) { onLeave(); return; }
      px = e.clientX;
      py = e.clientY;
      const el = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLElement | null;
      hovered = el;
      if (el && !items.has(el)) {
        const r = el.getBoundingClientRect();
        items.set(el, { x: 0, y: 0, g: 0, gx: px - r.left, gy: py - r.top });
      }
      const card = (e.target as Element | null)?.closest?.(CARD) as HTMLElement | null;
      hoveredCard = card;
      if (card && !cards.has(card)) {
        const r = card.getBoundingClientRect();
        cards.set(card, { g: 0, x: px - r.left, y: py - r.top });
      }
      if (items.size || cards.size) kick();
    };
    const onLeave = () => { hovered = null; hoveredCard = null; kick(); };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
