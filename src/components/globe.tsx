"use client";

import { useEffect, useRef } from "react";
import { motionAllowed } from "@/lib/look";

/** Land on a 2.5 degree grid, from 85 north to 65 south, one bit per square (Natural Earth, public domain). */
const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAPCf//8HAAAAAAAAAAAAAAAAyPzz//8A4AAAAAADAAAAAACAlAnw//8AAAAAB4AfAAAAAADAAywA/P8AAABgAP4fAAEAAQIAPvYH+H8AAABguP//7x8A4P//K9wc+B8AgH+g1///////z////z98+AMC4L/8////////AP///684+AAB8P7///////9/wP///wMGcAAAfP7//////38fgAf+/wd+AAAAfP7//////wEBAAH4/x9+AABAKP//////f8ABAADw/3//AQCw+P///////8AAAADg////AwDA/////////wAAAADA//8vBwDA/////////wAAAADA//8/AACA/6/v////fwAAAADA//8PAACA1wf3////PwIAAADA//8HAADwYW/P////DwEAAACA//8DAADwQPnP//9/BAEAAACA//8DAAAAD+D/////yAAAAAAA/v8BAADgD8D/////IAAAAAAA+n8AAADwf9f/////AQAAAAAA/IMAAADw///3////AQAAAAAA8IEAAAD8/7/P////AAAAAAAA4AEAAAD8/79/+P9/AQAAAAAAwBEAAAD+/3//8OcHAAAAAAAAwBsYAAD8/39/4MMLAAAAAAAAAB4AAAD+//8e4IEHAQAAAAAAAHAAAAD+//8HwIAPAwAAAAAAAAAUAAD8//8JwIAGAAAAAAAAAID+AAD4//8PAIAABAAAAAAAAAD+AQDw/f8PAAEBAAAAAAAAAAD+DwAA8P8HAIBhAAAAAAAAAAD/DwAA8P8DAABzAAAAAAAAAAD/PwAA8P8BAABzMQAAAAAAAAD//wEA8P8AAAACwQMAAAAAAAD//wMA4P8AAAAEgAcAAAAAAAD//wMA4P8AAACABQEAAAAAAAD+/wEA4P8AAAAAAAAAAAAAAAD+/wAA4P8IAAAAMAAAAAAAAAD4/wAA4P8MAAAAfgIAAAAAAADw/wAA4D8MAAAA/gcAAAAAAADw/wAA4D8GAADA/w8AAAAAAADwPwAAwD8GAADg/w8AAAAAAADwHwAAwB8AAADg/x8AAAAAAAD4DwAAgB8AAADA/x8AAAAAAAD4DwAAgA8AAADA/x8AAAAAAAD4BwAAgAMAAADAwx8AAAAAAAD4AQAAAAAAAAAAAA8AAAAAAAD4AAAAAAAAAAAAAARAAAAAAAA8AAAAAAAAAAAAAAQgAAAAAAA4AAAAAAAAAAAAAAAQAAAAAAAcAAAAAAAAAAAAAAAIAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAMAQAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAA";
const COLS = 144, ROWS = 60, RAD = Math.PI / 180;
/** Latitude and longitude of the cities the lights travel between. */
const CITIES = [[48.9, 2.4], [51.5, -0.1], [52.5, 13.4], [40.4, -3.7], [30, 31.2], [6.5, 3.4], [25.2, 55.3], [19.1, 72.9], [28.6, 77.2], [1.4, 103.8], [13.8, 100.5], [35.7, 139.7], [37.6, 127], [31.2, 121.5], [-33.9, 151.2], [40.7, -74], [43.7, -79.4], [37.8, -122.4], [19.4, -99.1], [34, -118.2], [41, 29], [59.3, 18.1], [-1.3, 36.8], [25.8, -80.2], [47.6, -122.3], [39.9, 116.4]];
type V = [number, number, number];
type Link = { a: V; b: V; lift: number; start: number; time: number };

const toVec = (lat: number, lon: number): V => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];

function landPoints() {
  const bits = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));
  const out: V[] = [];
  const n = 30000;
  for (let i = 0; i < n; i++) { // evenly spread over the sphere, then only the land is kept
    const lat = Math.asin(1 - (2 * (i + 0.5)) / n) / RAD;
    const lon = ((i * 137.50776) % 360) - 180;
    const row = Math.floor((85 - lat) / 2.5), k = row * COLS + Math.floor((lon + 180) / 2.5);
    if (row >= 0 && row < ROWS && (bits[k >> 3] >> (k & 7)) & 1) out.push(toVec(lat, lon));
  }
  return out;
}

/**
 * The login panel's picture: the top of a turning globe made of dots, with lights travelling between cities.
 * One canvas draws everything, so nothing else on the page has to move. It stops when it is out of sight.
 */
export function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current, box = canvas?.parentElement, ctx = canvas?.getContext("2d");
    if (!canvas || !box || !ctx) return;
    const points = landPoints(), cities = CITIES.map(([a, b]) => toVec(a, b));
    let w = 0, h = 0, R = 0, cx = 0, cy = 0, frame = 0, seen = true, last = 0, next = 0;
    let turn = -12 * RAD, pull = 0, pullTo = 0;
    let links: Link[] = [];
    let colours = ["#fff", "#fff", "#fff"];
    const tilt = -24 * RAD, ct = Math.cos(tilt), st = Math.sin(tilt);

    const project = ([x, y, z]: V, s: number, c: number, up = 1): V => {
      const x1 = x * c + z * s, z1 = z * c - x * s;
      return [cx + R * up * x1, cy - R * up * (y * ct - z1 * st), y * st + z1 * ct];
    };

    const draw = (now: number) => {
      const a = turn + pull, s = Math.sin(a), c = Math.cos(a);
      ctx.clearRect(0, 0, w, h);
      // dots, in four steps of brightness: faint at the rim, clear towards the middle
      const steps = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      const size = Math.max(1.5, R / 330);
      for (const p of points) {
        const [x, y, z] = project(p, s, c);
        if (z < 0.02 || y > h || x < 0 || x > w) continue;
        const k = Math.min(3, Math.floor(z * 5)), d = size * (0.55 + 0.45 * Math.min(1, z * 2));
        steps[k].rect(x - d / 2, y - d / 2, d, d);
      }
      ctx.fillStyle = colours[0];
      steps.forEach((p, i) => { ctx.globalAlpha = 0.35 + i * 0.2; ctx.fill(p); });
      // cities
      ctx.fillStyle = "#fff";
      for (const v of cities) {
        const [x, y, z] = project(v, s, c);
        if (z < 0.08) continue;
        ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x, y, size * 1.1, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.arc(x, y, size * (3 + Math.sin(now / 600 + v[0] * 9)), 0, 7); ctx.fill();
      }
      // lights
      ctx.lineCap = "round";
      links = links.filter((l) => now < l.start + l.time);
      for (const l of links) {
        const t = (now - l.start) / l.time, head = Math.min(1, t * 1.5), tail = Math.max(0, t * 1.5 - 0.5);
        const N = 28, angle = Math.acos(Math.max(-1, Math.min(1, l.a[0] * l.b[0] + l.a[1] * l.b[1] + l.a[2] * l.b[2]))), sn = Math.sin(angle);
        const at = (q: number) => {
          const m = Math.sin((1 - q) * angle) / sn, n = Math.sin(q * angle) / sn;
          return project([l.a[0] * m + l.b[0] * n, l.a[1] * m + l.b[1] * n, l.a[2] * m + l.b[2] * n], s, c, 1 + l.lift * Math.sin(Math.PI * q));
        };
        let from = at(tail);
        for (let i = 1; i <= N; i++) {
          const to = at(tail + ((head - tail) * i) / N);
          if (from[2] > -0.05 && to[2] > -0.05) {
            ctx.strokeStyle = colours[i > N * 0.6 ? 2 : 1]; ctx.globalAlpha = (i / N) ** 1.5; ctx.lineWidth = size * 1.1;
            ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(to[0], to[1]); ctx.stroke();
          }
          from = to;
        }
        if (from[2] > -0.05 && head < 1) {
          ctx.fillStyle = "#fff";
          ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(from[0], from[1], size * 4, 0, 7); ctx.fill();
          ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(from[0], from[1], size * 1.5, 0, 7); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const addLink = (now: number, started = 0) => {
      const s = Math.sin(turn), c = Math.cos(turn);
      const front = cities.filter((v) => { const p = project(v, s, c); return p[2] > 0.15 && p[1] < h * 1.05 && p[0] > 0 && p[0] < w; });
      const a = front[Math.floor(Math.random() * front.length)], b = front[Math.floor(Math.random() * front.length)];
      if (!a || !b) return;
      const far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (far > 0.2) links.push({ a, b, lift: 0.06 + far * 0.14, start: now - started, time: 2200 + far * 1100 });
    };

    const tick = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      turn -= dt * 0.00006;
      pull += (pullTo - pull) * Math.min(1, dt * 0.003);
      if (now > next && links.length < 7) { addLink(now); next = now + 450; }
      draw(now);
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (motionAllowed()) {
        if (seen && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); }
      } else {
        links = []; for (let i = 0; i < 9; i++) addLink(1e6, 1700);
        draw(1e6); links = [];
      }
    };

    const layout = () => {
      const css = getComputedStyle(box);
      colours = ["--globe-dot", "--globe-from", "--globe-to"].map((v) => css.getPropertyValue(v).trim() || "#fff");
      w = box.clientWidth; h = box.clientHeight;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = w * ratio; canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // keep in step with --globe-* in scenes.css, which draws the glow around the same circle
      const get = (v: string) => parseFloat(css.getPropertyValue(v));
      R = w * get("--globe-r"); cx = w * get("--globe-x");
      cy = (h - get("--globe-show") * 16) + R;
      start();
    };

    const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") pullTo = (e.clientX / innerWidth - 0.5) * 0.35; };
    const size = new ResizeObserver(layout);
    size.observe(box);
    const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); });
    sight.observe(box);
    const look = new MutationObserver(layout);
    look.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-accent", "data-motion"] });
    addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(frame); size.disconnect(); sight.disconnect(); look.disconnect();
      removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", start);
    };
  }, []);

  return <div aria-hidden className="globe"><span className="globe-glow" /><canvas ref={ref} /></div>;
}
