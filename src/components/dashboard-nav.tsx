"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { DASH } from "@/lib/dashboard";

export function DashboardNav() {
  const path = usePathname();
  return (
    <>
    {/* phones: the first page shows the menu as tiles, like an app's home screen; the others a way back to it */}
    {path !== "/dashboard" && <Link href="/dashboard" className="-mb-3 inline-flex items-center gap-1 self-start py-1 text-sm font-semibold text-accent md:hidden"><ChevronLeft size={18} aria-hidden />Dashboard</Link>}
    <nav aria-label="Dashboard" className={`side-panel md:flex md:flex-col md:gap-1 ${path === "/dashboard" ? "menu-tiles" : "max-md:hidden"}`}>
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
    </>
  );
}
