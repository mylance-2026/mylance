import type { CSSProperties } from "react";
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

/** The site-wide background. All scenes are here; CSS draws only the one the visitor chose. */
export function Scene() {
  return (
    <div aria-hidden className="scene">
      <span className="scene-wash" />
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
