"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { isPublic } from "@/lib/data";
import type { Db } from "@/lib/demo/store";

export type SearchItem = { label: string; href: string; /** everything the results page looks through */ text: string };

/** What the service search may suggest: only services and skills that are on Mylance now. */
export function serviceSuggestions(db: Db): { items: SearchItem[]; skills: string[] } {
  const services = db.services.filter(isPublic).flatMap((s) => {
    const seller = db.users.find((u) => u.id === s.sellerId);
    return seller?.suspended ? [] : [{ s, seller }];
  });
  return {
    items: services.map(({ s, seller }) => ({ label: s.title, href: `/services/${s.id}`, text: [s.title, s.description, ...s.tags, seller?.name ?? ""].join(" ") })),
    skills: services.flatMap(({ s }) => s.tags),
  };
}

/**
 * A search field that suggests only what exists on Mylance. The browser's own suggestions (earlier
 * entries, autofill, spelling) are switched off. When nothing matches, it says so.
 */
export function SearchBox({ id, name, value, onChange, items, skills, ready, placeholder, className = "input", onPickSkill }: {
  id: string; name?: string; value: string; onChange: (v: string) => void; items: SearchItem[]; skills: string[]; ready: boolean;
  placeholder?: string; className?: string; onPickSkill?: (skill: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const k = value.trim().toLowerCase();
  const found = k ? items.filter((i) => i.text.toLowerCase().includes(k)) : [];
  const options = [
    ...[...new Map(skills.map((s) => [s.toLowerCase(), s])).values()].filter((s) => k && s.toLowerCase().includes(k) && s.toLowerCase() !== k).slice(0, 3).map((skill) => ({ skill, label: skill, href: "" })),
    ...found.slice(0, 5).map((i) => ({ skill: "", ...i })),
  ];
  const none = found.length === 0 && options.length === 0;
  const show = open && ready && k !== "";
  const pick = (o: (typeof options)[number]) => {
    setOpen(false);
    if (o.href) return router.push(o.href);
    onChange(o.skill);
    onPickSkill?.(o.skill);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && show) { e.preventDefault(); setOpen(false); }
    if (!show || options.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((active + 1) % options.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive(active <= 0 ? options.length - 1 : active - 1); }
    if (e.key === "Enter" && options[active]) { e.preventDefault(); pick(options[active]); }
  };
  return (
    <div className="search-box min-w-0 flex-1" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <input id={id} name={name} type="text" inputMode="search" enterKeyHint="search" value={value} placeholder={placeholder} className={className}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
        autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} data-1p-ignore data-lpignore="true"
        role="combobox" aria-expanded={show && !none} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={show && active >= 0 ? `${id}-${active}` : undefined} />
      {show && (
        <div className="search-list">
          {none && <p role="status" className="px-4 py-3 text-sm">We don&apos;t have that yet.</p>}
          <ul id={`${id}-list`} role="listbox" aria-label="Suggestions" hidden={none}>
            {options.map((o, i) => {
              const Icon = o.skill ? Search : ArrowUpRight;
              const row = <><Icon size={15} className="shrink-0 opacity-60" aria-hidden /><span className="truncate">{o.label}</span><span className="ml-auto shrink-0 text-xs opacity-60">{o.skill ? "Skill" : ""}</span></>;
              return (
                <li key={o.href || o.skill} id={`${id}-${i}`} role="option" aria-selected={i === active} onPointerMove={() => setActive(i)}>
                  {o.href
                    ? <Link href={o.href} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(false)}>{row}</Link>
                    : <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>{row}</button>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
