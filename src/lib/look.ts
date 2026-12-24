/**
 * The visitor's own look: theme, colour, background, motion and so on. It is kept in this browser
 * only (localStorage) and applied as data-* attributes on <html>, which the CSS reads. Every value
 * is checked against the lists below, so nothing else can ever reach the page.
 */
export const THEMES = [
  { id: "auto", name: "Match device", mode: "light" },
  { id: "mylance", name: "Mylance", mode: "light" },
  { id: "sky", name: "Sky", mode: "light" },
  { id: "mint", name: "Mint", mode: "light" },
  { id: "blush", name: "Blush", mode: "light" },
  { id: "lavender", name: "Lavender", mode: "light" },
  { id: "peach", name: "Peach", mode: "light" },
  { id: "paper", name: "Paper", mode: "light" },
  { id: "midnight", name: "Midnight", mode: "dark" },
  { id: "black", name: "Black", mode: "dark" },
  { id: "ocean", name: "Ocean", mode: "dark" },
  { id: "forest", name: "Forest", mode: "dark" },
  { id: "grape", name: "Grape", mode: "dark" },
  { id: "sunset", name: "Sunset", mode: "dark" },
  { id: "rose", name: "Rose", mode: "dark" },
] as const;

/** Every option other than the theme. The first value is the default and sets no attribute. */
export const OPTIONS = {
  accent: { label: "Colour", values: [["theme", "Theme colour"], ["blue", "Blue"], ["violet", "Violet"], ["pink", "Pink"], ["red", "Red"], ["orange", "Orange"], ["green", "Green"], ["teal", "Teal"], ["graphite", "Graphite"]] },
  scene: { label: "Background", values: [["orbits", "Orbits"], ["ribbons", "Ribbons"], ["glow", "Glow"], ["bubbles", "Bubbles"], ["waves", "Waves"], ["stars", "Stars"], ["grid", "Grid"], ["plain", "Plain"]] },
  motion: { label: "Animations", values: [["full", "Full"], ["calm", "Calm"], ["off", "Off"]] },
  surface: { label: "Cards", values: [["glass", "Glass"], ["solid", "Solid"], ["outline", "Outline"]] },
  corners: { label: "Corners", values: [["round", "Round"], ["soft", "Soft"], ["sharp", "Sharp"]] },
  font: { label: "Font", values: [["modern", "Modern"], ["rounded", "Rounded"], ["classic", "Classic"], ["mono", "Mono"]] },
  text: { label: "Text size", values: [["normal", "Normal"], ["small", "Small"], ["large", "Large"], ["xl", "Largest"]] },
} as const;

export type OptionKey = keyof typeof OPTIONS;
export type Look = { theme: string } & Record<OptionKey, string>;

export const LOOK_KEY = "mylance.look";
const KEYS = Object.keys(OPTIONS) as OptionKey[];
const ALLOWED: Record<string, string[]> = {
  theme: THEMES.map((t) => t.id),
  ...Object.fromEntries(KEYS.map((k) => [k, OPTIONS[k].values.map((v) => v[0])])),
};
const DARK: string[] = THEMES.filter((t) => t.mode === "dark").map((t) => t.id);

export const DEFAULT_LOOK: Look = {
  theme: "mylance",
  ...(Object.fromEntries(KEYS.map((k) => [k, OPTIONS[k].values[0][0]])) as Record<OptionKey, string>),
};

/** Turns anything (a stored string, null, damaged data) into a complete, valid look. */
export function parseLook(raw: string | null): Look {
  const out: Look = { ...DEFAULT_LOOK };
  try {
    const x = JSON.parse(raw ?? "null") as Record<string, unknown> | null;
    if (x && typeof x === "object")
      for (const k of ["theme", ...KEYS] as (keyof Look)[]) {
        const v = x[k];
        if (typeof v === "string" && ALLOWED[k].includes(v)) out[k] = v;
      }
  } catch { /* damaged: use the default */ }
  return out;
}

/** The attributes <html> gets for a look. null means "remove it". */
export function lookAttributes(look: Look, deviceDark: boolean): Record<string, string | null> {
  const theme = look.theme === "auto" ? (deviceDark ? "midnight" : "mylance") : look.theme;
  return {
    "data-theme": theme,
    "data-mode": DARK.includes(theme) ? "dark" : "light",
    ...Object.fromEntries(KEYS.map((k) => [`data-${k}`, look[k] === DEFAULT_LOOK[k] ? null : look[k]])),
  };
}

/**
 * The same as parseLook + lookAttributes, as a tiny script that runs in <head> before anything is
 * drawn, so the page never flashes in the wrong theme. look.test.ts checks the two agree.
 */
export const BOOT_SCRIPT = `(function(){try{var A=${JSON.stringify(ALLOWED)},D=${JSON.stringify(DARK)},F=${JSON.stringify(DEFAULT_LOOK)},s={},r=document.documentElement;try{s=JSON.parse(localStorage.getItem(${JSON.stringify(LOOK_KEY)}))||{}}catch(e){}for(var k in A){var v=A[k].indexOf(s[k])>-1?s[k]:F[k];if(k==="theme"){if(v==="auto")v=matchMedia("(prefers-color-scheme: dark)").matches?"midnight":"mylance";r.setAttribute("data-theme",v);r.setAttribute("data-mode",D.indexOf(v)>-1?"dark":"light")}else if(v!==F[k])r.setAttribute("data-"+k,v)}}catch(e){}})()`;

/* ---------- in the browser ---------- */
let current: Look | null = null;
const subs = new Set<() => void>();
const deviceDark = () => matchMedia("(prefers-color-scheme: dark)");

function apply(look: Look) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(lookAttributes(look, deviceDark().matches))) {
    if (v === null) root.removeAttribute(k);
    else root.setAttribute(k, v);
  }
}
function changed(look: Look) {
  current = look;
  apply(look);
  subs.forEach((f) => f());
}

export function getLook(): Look {
  if (!current) {
    let raw: string | null = null;
    try { raw = localStorage.getItem(LOOK_KEY); } catch { /* storage blocked */ }
    current = parseLook(raw);
  }
  return current;
}
export const getServerLook = () => DEFAULT_LOOK;

export function setLook(patch: Partial<Look>) {
  const next = parseLook(JSON.stringify({ ...getLook(), ...patch }));
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(next)); } catch { /* storage blocked: lasts until the page is closed */ }
  changed(next);
}

/** Follows changes made in other tabs and, for "Match device", the device switching to dark. */
export function subscribeLook(cb: () => void) {
  if (subs.size === 0) {
    window.addEventListener("storage", onStorage);
    deviceDark().addEventListener("change", onDevice);
  }
  subs.add(cb);
  return () => {
    subs.delete(cb);
    if (subs.size === 0) {
      window.removeEventListener("storage", onStorage);
      deviceDark().removeEventListener("change", onDevice);
    }
  };
}
const onStorage = (e: StorageEvent) => { if (e.key === LOOK_KEY || e.key === null) changed(parseLook(e.key ? e.newValue : null)); };
const onDevice = () => { if (getLook().theme === "auto") apply(getLook()); };

/** True when neither the device nor the visitor's own setting asks for less movement. */
export const motionAllowed = () =>
  !matchMedia("(prefers-reduced-motion: reduce)").matches && document.documentElement.dataset.motion !== "off";
