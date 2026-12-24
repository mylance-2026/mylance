import type { CSSProperties } from "react";
import { Camera, Code2, Languages, Megaphone, PenTool } from "lucide-react";
import { LogoMark } from "./logo";

const vars = (v: Record<string, string>) => v as CSSProperties;

/**
 * Silky ribbons, like the ones that make up the logo: a bundle of fine lines whose spacing opens and
 * closes along the way. Every line repeats after 1200 units and the picture is two repeats wide, so
 * sliding it by half its width loops without a jump.
 */
function ribbon(lines: number, lift: number, bend: number) {
  return Array.from({ length: lines }, (_, i) => {
    const t = i / (lines - 1) - 0.5;
    const y = (x: number) => 200 + lift * Math.sin((x / 1200) * 2 * Math.PI + t * bend) + t * 70 * (1.15 + Math.cos((x / 1200) * 2 * Math.PI));
    let d = `M0 ${y(0).toFixed(1)}`;
    for (let x = 40; x <= 2400; x += 40) d += `L${x} ${y(x).toFixed(1)}`;
    return d;
  });
}
const RIBBONS = [{ id: "a", d: ribbon(16, 74, 1.5) }, { id: "b", d: ribbon(12, -58, -1.9) }];

const BUBBLES: [string, string, string, string, string, boolean][] = [
  ["6%", "90px", "44s", "-6s", "60vh", false], ["22%", "40px", "36s", "-20s", "20vh", true], ["38%", "64px", "52s", "-34s", "76vh", false], ["55%", "30px", "32s", "-14s", "34vh", true],
  ["70%", "110px", "60s", "-44s", "14vh", false], ["84%", "48px", "40s", "-28s", "70vh", false], ["93%", "76px", "54s", "-10s", "40vh", true],
];
const WAVE = "M0 60 C150 10 350 10 500 60 S850 110 1000 60 S1350 10 1500 60 S1850 110 2000 60 V200 H0Z";

/**
 * The home page circle, grown until it fills the page: more rings around the same centre, freelancers'
 * trades travelling on the nearest one, and points and light trails on the others. The box it is put
 * in is the circle itself, so a radius of 1 is the circle's own edge.
 */
const RINGS = [1.24, 1.56, 1.96, 2.46, 3.08, 3.86, 4.8];
const INNER_RINGS = [0.4, 0.72, 1];
const TRADES = [Code2, PenTool, Camera, Megaphone, Languages];
/** radius, seconds per turn, starting angle, colour */
const TRAILS: [number, number, number, string][] = [[1.56, 58, 205, "--g1"], [1.96, 74, 20, "--g3"], [2.46, 92, 150, "--g2"], [3.08, 118, 215, "--g1"]];

function arc(r: number, degrees: number) {
  const a = (-degrees * Math.PI) / 180;
  return `M${(100 + 100 * r * Math.cos(a)).toFixed(2)} ${(100 + 100 * r * Math.sin(a)).toFixed(2)}A${100 * r} ${100 * r} 0 0 1 ${100 + 100 * r} 100`;
}

function Orbits({ id, inner }: { id: string; inner?: boolean }) {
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
      {TRADES.map((Icon, i) => (
        <span key={i} className="orbit-turn orbit-arm" style={vars({ "--t": "80s", "--a": `${i * 72 - 60}deg`, "--r": String(RINGS[0]) })}>
          <span className="orbit-seat"><span className="orbit-token"><Icon /></span></span>
        </span>
      ))}
    </div>
  );
}

/** The site-wide background. All scenes are here; CSS draws only the one the visitor chose. */
export function Scene() {
  return (
    <div aria-hidden className="scene">
      <span className="scene-wash" />
      <div className="scene-layer scene-orbits"><Orbits id="scene" inner /></div>
      <div className="scene-layer scene-ribbons">
        {RIBBONS.map((r) => (
          <div key={r.id} className={`ribbon ribbon-${r.id}`}>
            <svg viewBox="0 0 2400 400" preserveAspectRatio="none">
              <defs>
                <linearGradient id={`ribbon-${r.id}`} gradientUnits="userSpaceOnUse" x1="0" x2="1200" y1="0" y2="0" spreadMethod="repeat">
                  {["--g1", "--g2", "--g3", "--g2", "--g1"].map((c, i) => <stop key={i} offset={i / 4} style={{ stopColor: `var(${c})` }} />)}
                </linearGradient>
              </defs>
              {r.d.map((d) => <path key={d.slice(0, 40)} d={d} fill="none" stroke={`url(#ribbon-${r.id})`} strokeWidth="1.3" vectorEffect="non-scaling-stroke" />)}
            </svg>
          </div>
        ))}
      </div>
      <div className="scene-layer scene-glow"><span className="blob blob-1" /><span className="blob blob-2" /><span className="blob blob-3" /></div>
      <div className="scene-layer scene-bubbles">
        {BUBBLES.map(([x, w, t, delay, rest, wide]) => <span key={x} className={`bubble ${wide ? "lg-only" : ""}`} style={vars({ "--x": x, "--w": w, "--t": t, "--delay": delay, "--rest": rest })} />)}
      </div>
      <div className="scene-layer scene-waves">
        {["var(--g1)", "var(--g2)", "var(--g3)"].map((c, i) => (
          <svg key={c} className={`wave wave-${i + 1}`} viewBox="0 0 2000 200" preserveAspectRatio="none"><path d={WAVE} style={{ fill: c }} /></svg>
        ))}
      </div>
      <div className="scene-layer scene-stars"><span className="star-field" /><span className="star-field star-field-2" /></div>
      <div className="scene-layer scene-grid"><span className="grid-lines" /></div>
    </div>
  );
}

/** The home page picture: Mylance's slogan as three points orbiting the logo. */
export function HeroOrbit() {
  const nodes = [["Connect", "left-1/2 top-0"], ["Grow", "left-[6.7%] top-3/4"], ["Succeed", "left-[93.3%] top-3/4"]];
  return (
    <div aria-hidden className="hero-scene relative mx-auto aspect-square w-full max-w-[19rem] select-none sm:max-w-[34rem]">
      <Orbits id="hero" />
      <div className="hero-glow absolute inset-[12%] rounded-full" />
      <div className="absolute inset-0 rounded-full border border-fg/15" />
      <div className="absolute inset-[14%] rounded-full border border-dashed border-accent/45" />
      <div className="absolute inset-[30%] rounded-full border border-fg/15" />
      <div className="absolute inset-[4%] [animation:orbit_48s_linear_infinite]">
        {nodes.map(([label, pos]) => (
          <div key={label} className={`absolute ${pos} -translate-x-1/2 -translate-y-1/2`}>
            <div className="[animation:orbit-rev_48s_linear_infinite]">
              <span className="flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold shadow-[0_10px_30px_-10px_var(--halo)] sm:px-4 sm:py-2">
                <span className="h-2 w-2 rounded-full bg-accent" />{label}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-[28%] grid place-items-center [animation:float-y_6s_ease-in-out_infinite]">
        <LogoMark className="w-full" priority />
      </div>
    </div>
  );
}
