"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { DASH } from "@/lib/dashboard";

export function DashboardNav() {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the menu is one scrolling row: keep the current page's tab in view.
  useEffect(() => {
    const el = nav.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={nav} aria-label="Dashboard" className="side-panel relative flex gap-1 overflow-x-auto max-md:-mx-4 max-md:px-4 max-md:[scrollbar-width:none] md:flex-col">
      {DASH.map((d) => {
        const href = d.slug ? `/dashboard/${d.slug}` : "/dashboard";
        const active = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm md:whitespace-normal md:rounded-2xl ${active ? "glossy-pill text-fg" : "text-muted hover:text-fg"}`}
          >
            <d.icon size={16} aria-hidden /> {d.title}
          </Link>
        );
      })}
    </nav>
  );
}
