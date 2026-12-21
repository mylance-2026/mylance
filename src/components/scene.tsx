import type { CSSProperties, ReactNode } from "react";
import { LogoMark } from "./logo";

const vars = (v: Record<string, string>) => v as CSSProperties;

/** A phone drawn in CSS, in the colours of the current theme. */
function Phone({ children }: { children: ReactNode }) {
  return <div className="phone"><div className="phone-screen">{children}</div></div>;
}

const Lines = () => <span className="grid flex-1 gap-[3cqw]"><i className="ph-line w-4/5" /><i className="ph-line w-1/2" /></span>;

/** Wordless screens for the small phones drifting in the background. */
const SCREENS = [
  <Phone key="list"><div className="ph-hero" /><div className="ph-row"><i className="ph-dot" /><Lines /></div><div className="ph-row"><i className="ph-dot" /><Lines /></div><div className="ph-card"><i className="ph-line" /><i className="ph-line w-2/3" /></div></Phone>,
  <Phone key="chat"><div className="ph-row"><i className="ph-dot" /><Lines /></div><div className="ph-bubble w-2/3"><i className="ph-line" /></div><div className="ph-bubble me w-1/2"><i className="ph-line" /></div><div className="ph-bubble w-3/4"><i className="ph-line" /></div></Phone>,
  <Phone key="card"><div className="ph-card"><i className="ph-line w-1/2" /><i className="ph-line" /></div><div className="ph-hero" /><div className="ph-card"><i className="ph-line" /><i className="ph-line w-2/3" /></div></Phone>,
];

// x position, width, opacity, tilt, time to cross, where in the loop it starts, resting height
const FLY: [string, string, string, string, string, string, string, boolean][] = [
  ["4%", "84px", ".34", "-14deg", "58s", "-12s", "62vh", false],
  ["80%", "104px", ".38", "12deg", "66s", "-40s", "18vh", false],
  ["47%", "58px", ".24", "-8deg", "82s", "-66s", "74vh", false],
  ["25%", "66px", ".26", "16deg", "74s", "-30s", "10vh", true],
  ["93%", "72px", ".3", "-18deg", "62s", "-20s", "66vh", true],
  ["64%", "52px", ".22", "10deg", "90s", "-8s", "48vh", true],
];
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
      <div className="scene-layer scene-devices">
        {FLY.map(([x, w, o, a, t, delay, rest, wide], i) => (
          <div key={x} className={`fly ${wide ? "lg-only" : ""}`} style={vars({ "--x": x, "--w": w, "--o": o, "--a": a, "--t": t, "--delay": delay, "--rest": rest })}>{SCREENS[i % SCREENS.length]}</div>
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

/** The home page picture: the marketplace on three hovering phones. Decoration only. */
export function HeroPhones() {
  return (
    <div aria-hidden className="hero-scene select-none">
      <div className="halo" />
      <div className="hero-phone hero-left"><div><Phone>
        <b>Messages</b>
        <div className="ph-bubble">Here is the first draft.</div>
        <div className="ph-bubble me">Love it! One small change?</div>
        <div className="ph-bubble">Of course, on it now.</div>
        <div className="ph-bubble me">Perfect.</div>
      </Phone></div></div>
      <div className="hero-phone hero-right"><div><Phone>
        <b>Choose a package</b>
        {["Basic", "Standard", "Premium"].map((p) => <div key={p} className="ph-card"><b>{p}</b><i className="ph-line w-4/5" /></div>)}
        <div className="ph-btn">Continue</div>
      </Phone></div></div>
      <div className="hero-phone hero-main"><div><Phone>
        <div className="grid place-items-center pt-[2cqw]"><LogoMark className="w-[46cqw]" priority /></div>
        <div className="ph-card"><b>Website project</b><span className="text-muted">In progress</span><span className="ph-bar"><i /></span></div>
        <div className="ph-card"><div className="ph-row"><i className="ph-dot" /><Lines /></div><div className="ph-row"><i className="ph-dot" /><Lines /></div></div>
        <div className="ph-hero" />
        <div className="ph-btn">Approve delivery</div>
      </Phone></div></div>
      {([["Connect", "left-0 top-[8%] sm:left-[4%]", "-1s"], ["Grow", "right-0 top-[4%] sm:right-[5%]", "-3s"], ["Succeed", "bottom-[5%] left-[2%] sm:left-[8%]", "-4.5s"]] as const).map(([t, pos, d]) => (
        <span key={t} className={`hero-chip ${pos} flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold shadow-lg`} style={vars({ "--delay": d })}>
          <span className="h-2 w-2 rounded-full bg-accent" />{t}
        </span>
      ))}
    </div>
  );
}
