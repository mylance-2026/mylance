"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN } from "@/lib/admin";
import { useSession } from "@/lib/demo/store";

export function AdminNav() {
  const path = usePathname();
  const { user } = useSession();
  // Nobody else gets to see what the admin area contains, not even the names of its pages.
  if (!user?.isAdmin) return null;
  return (
    <nav aria-label="Admin" className="side-panel flex gap-1 overflow-x-auto md:flex-col">
      {ADMIN.map((a) => {
        const href = a.slug ? `/admin/${a.slug}` : "/admin";
        const active = path === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm md:whitespace-normal md:rounded-2xl ${active ? "glossy-pill text-fg" : "text-muted hover:text-fg"}`}>
            <a.icon size={16} aria-hidden /> {a.title}
          </Link>
        );
      })}
    </nav>
  );
}
