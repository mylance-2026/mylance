import type { CSSProperties } from "react";
import { Camera, Code2, Languages, Megaphone, PenTool, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { LogoMark } from "./logo";

const vars = (v: Record<string, string>) => v as CSSProperties;

/**
 * The home page circle, grown until it fills the page: more rings around the same centre, freelancers'
 * trades travelling on the nearest one, and points and light trails on the others. The box it is put
 * in is the circle itself, so a radius of 1 is the circle's own edge.
 */
const RINGS = [1.24, 1.56, 1.96, 2.46, 3.08, 3.86, 4.8];
const INNER_RINGS = [0.4, 0.72, 1];
const TRADES: [LucideIcon, string, string][] = [[Code2, "development", "Development & IT"], [PenTool, "design", "Design & Creative"], [Camera, "video", "Video & Animation"], [Megaphone, "marketing", "Digital Marketing"], [Languages, "translation", "Translation"]];
/** radius, seconds per turn, starting angle, colour */
const TRAILS: [number, number, number, string][] = [[1.56, 58, 205, "--g1"], [1.96, 74, 20, "--g3"], [2.46, 92, 150, "--g2"], [3.08, 118, 215, "--g1"]];

function arc(r: number, degrees: number) {
  const a = (-degrees * Math.PI) / 180;
  return `M${(100 + 100 * r * Math.cos(a)).toFixed(2)} ${(100 + 100 * r * Math.sin(a)).toFixed(2)}A${100 * r} ${100 * r} 0 0 1 ${100 + 100 * r} 100`;
}

/** The trades on the nearest ring. As links (front page) each opens its category. */
function Trades({ links }: { links?: boolean }) {
  return TRADES.map(([Icon, slug, name], i) => (
    <span key={slug} className="orbit-turn orbit-arm" style={vars({ "--t": "80s", "--a": `${i * 72 - 60}deg`, "--r": String(RINGS[0]) })}>
      <span className="orbit-seat">
        {links ? <Link href={`/categories/${slug}`} aria-label={name} title={name} className="orbit-token"><Icon aria-hidden /></Link> : <span className="orbit-token"><Icon /></span>}
      </span>
    </span>
  ));
}

export function Orbits({ id, inner }: { id: string; inner?: boolean }) {
  const rings = inner ? [...INNER_RINGS, ...RINGS] : RINGS;
  return (
    <div className="orbits">
      <svg viewBox="0 0 200 200">
        {rings.map((r, i) => <circle key={r} cx="100" cy="100" r={100 * r} fill="none" strokeWidth="1.2" strokeDasharray={i % 3 === 1 ? "3 6" : undefined} vectorEffect="non-scaling-stroke" style={{ stroke: `var(--g${(i % 3) + 1})`, opacity: Math.max(0.14, 0.5 - r * 0.09) }} />)}
      </svg>
      {TRAILS.map(([r, t, a, c], i) => (
        <svg key={r} viewBox="0 0 200 200" className={`orbit-turn ${i > 2 ? "orbit-wide" : ""}`} style={vars({ "--t": `${t}s`, "--a": `${a}deg` })}>
          <defs>
            <linearGradient id={`${id}-trail-${i}`} gradientUnits="userSpaceOnUse" x1={100 + 100 * r} y1="100" x2={100 + 100 * r * Math.cos(0.6)} y2={100 - 100 * r * Math.sin(0.6)}>
              <stop offset="0" style={{ stopColor: `var(${c})` }} /><stop offset="1" style={{ stopColor: `var(${c})`, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <path d={arc(r, 34)} fill="none" stroke={`url(#${id}-trail-${i})`} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <circle cx={100 + 100 * r} cy="100" r="1.8" style={{ fill: `var(${c})` }} />
        </svg>
      ))}
      {id === "scene" && <Trades />}
    </div>
  );
}

/** The site-wide background: soft colour in two corners and the orbits, all in the theme's colours. */
export function Scene() {
  return <div aria-hidden className="scene"><span className="scene-wash" /><Orbits id="scene" inner /></div>;
}

/** The home page picture: Mylance's slogan as three buttons orbiting the logo. */
const SLOGAN = [["Connect", "left-1/2 top-0", "/signup?role=client"], ["Grow", "left-[6.7%] top-3/4", "/signup?role=freelancer"], ["Succeed", "left-[93.3%] top-3/4", "/how-it-works"]];
export function HeroOrbit({ links }: { links?: boolean }) {
  return (
    <div className="hero-scene relative mx-auto aspect-square w-full max-w-[19rem] sm:max-w-[34rem]">
      <Orbits id="hero" />
      <div aria-hidden className="hero-glow absolute inset-[12%] rounded-full" />
      <div aria-hidden className="absolute inset-0 rounded-full border border-fg/15" />
      <div aria-hidden className="absolute inset-[14%] rounded-full border border-dashed border-accent/45" />
      <div aria-hidden className="absolute inset-[30%] rounded-full border border-fg/15" />
      <div aria-hidden className="absolute inset-[28%] grid place-items-center [animation:float-y_6s_ease-in-out_infinite]">
        <LogoMark className="w-full" priority />
      </div>
      <div className="orbits orbits-live"><Trades links={links} /></div>
      <div className="absolute inset-[4%] [animation:orbit_48s_linear_infinite]">
        {SLOGAN.map(([label, pos, href]) => (
          <div key={label} className={`absolute ${pos} -translate-x-1/2 -translate-y-1/2`}>
            <div className="[animation:orbit-rev_48s_linear_infinite]">
              <Link href={href} className="orbit-pill flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold text-fg shadow-[0_10px_30px_-10px_var(--halo)] sm:px-4 sm:py-2">
                <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />{label}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
