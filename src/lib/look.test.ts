import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BOOT_SCRIPT, DEFAULT_LOOK, OPTIONS, THEMES, lookAttributes, parseLook } from "./look";

const css = readFileSync("src/app/themes.css", "utf8");
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
const themes = Object.fromEntries([...css.matchAll(/\[data-theme="(\w+)"\] \{([^}]*)\}/g)].map((m) => [m[1], vars(m[2])]));
const accents = Object.fromEntries([...css.matchAll(/^html\[data-accent="(\w+)"\] \{([^}]*)\}/gm)].map((m) => [m[1], vars(m[2])]));
const accentsDark = Object.fromEntries([...css.matchAll(/^html\[data-mode="dark"\]\[data-accent="(\w+)"\] \{([^}]*)\}/gm)].map((m) => [m[1], vars(m[2])]));

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const real = THEMES.filter((t) => t.id !== "auto");

describe("themes", () => {
  it("has the same themes and accents in the CSS and the list", () => {
    expect(Object.keys(themes).sort()).toEqual(real.map((t) => t.id).sort());
    const ids = OPTIONS.accent.values.map((v) => v[0]).filter((v) => v !== "theme").sort();
    expect(Object.keys(accents).sort()).toEqual(ids);
    expect(Object.keys(accentsDark).sort()).toEqual(ids);
  });
  it.each(real.map((t) => [t.id, t.mode] as const))("%s: text is readable, with its own colour and every accent", (id, mode) => {
    const t = themes[id];
    expect(lum(t.background) > 0.4 ? "light" : "dark").toBe(mode);
    for (const bg of [t.background, t.surface, t["surface-elevated"]]) {
      expect(contrast(t["text-primary"], bg)).toBeGreaterThan(7);
      expect(contrast(t["text-secondary"], bg)).toBeGreaterThan(4.5);
    }
    const links = [t.accent, ...Object.values(mode === "dark" ? accentsDark : accents).map((a) => a.accent)];
    for (const a of links) for (const bg of [t.background, t.surface]) expect(contrast(a, bg)).toBeGreaterThan(4.5);
    for (const g of [t.g1, t.g2, t.g3]) expect(contrast(g, t.background)).toBeGreaterThan(3);
    expect(contrast("#ffffff", t.primary)).toBeGreaterThan(4.5);
    expect(contrast("#ffffff", t["primary-hover"])).toBeGreaterThan(4.5);
  });
  it.each(Object.keys(accents))("%s buttons keep white text readable", (a) => {
    expect(contrast("#ffffff", accents[a].primary)).toBeGreaterThan(4.5);
    expect(contrast("#ffffff", accents[a]["primary-hover"])).toBeGreaterThan(4.5);
  });
});

describe("saved look", () => {
  const cases: (string | null)[] = [
    null, "", "not json", "null", "[]", "5", '"x"',
    '{"theme":"ocean","motion":"off"}', '{"theme":"auto","accent":"pink"}',
    '{"theme":"\\"><script>alert(1)</script>","surface":"url(https://x)","font":7,"accent":null}',
    '{"theme":"constructor","surface":"__proto__"}',
  ];
  it("ignores anything that is not on the lists", () => {
    for (const c of [cases[2], cases[9], cases[10]]) expect(parseLook(c)).toEqual(DEFAULT_LOOK);
    expect(parseLook(cases[7])).toEqual({ ...DEFAULT_LOOK, theme: "ocean", motion: "off" });
  });
  it.each(cases.flatMap((c) => [[c, false], [c, true]] as const))("the script in <head> agrees with the app for %s (dark device: %s)", (raw, dark) => {
    const got: Record<string, string> = {};
    vi.stubGlobal("localStorage", { getItem: () => raw });
    vi.stubGlobal("matchMedia", () => ({ matches: dark }));
    vi.stubGlobal("document", { documentElement: { setAttribute: (k: string, v: string) => { got[k] = v; } } });
    new Function(BOOT_SCRIPT)();
    vi.unstubAllGlobals();
    expect(got).toEqual(Object.fromEntries(Object.entries(lookAttributes(parseLook(raw), dark)).filter(([, v]) => v !== null)));
  });
});
