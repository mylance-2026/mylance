"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Briefcase, Home, MessageCircle, Search, UserPlus, UserRound, Workflow } from "lucide-react";
import { useSession } from "@/lib/demo/store";
import { withContent } from "@/lib/site";
import { OPENING_SOON } from "@/lib/opening";
import type { HasContent } from "@/lib/server/public-data";

type Tab = { href: string; label: string; icon: typeof Home; match: (p: string) => boolean };

/** iPhone-style tab bar, shown on phones only, so the main places are one tap away with the thumb. */
function Bar({ pathname, has }: { pathname: string; has: HasContent }) {
  const { db, user } = useSession();
  const unread = user ? db.notifs.filter((n) => n.userId === user.id && !n.read).length : 0;
  const unreadMsgs = user
    ? db.convs.filter((c) => c.a === user.id || c.b === user.id)
        .reduce((n, c) => n + c.messages.filter((m) => m.from !== user.id && (!c.reads[user.id] || m.at > c.reads[user.id])).length, 0)
    : 0;
  // before signing in: what Mylance is and the way in; after: the marketplace and your own things
  const all: Tab[] = !user ? [
    { href: "/", label: "Home", icon: Home, match: (p) => p === "/" },
    { href: "/how-it-works", label: "Guide", icon: Workflow, match: (p) => p === "/how-it-works" },
    { href: "/explore", label: "Explore", icon: Search, match: (p) => ["/explore", "/categories", "/services", "/projects", "/freelancers"].some((x) => p.startsWith(x)) },
    { href: "/signup", label: "Sign up", icon: UserPlus, match: (p) => p === "/signup" },
    { href: "/login", label: "Log in", icon: UserRound, match: (p) => p === "/login" },
  ] : [
    { href: "/home", label: "Home", icon: Home, match: (p) => p === "/home" },
    { href: "/explore", label: "Explore", icon: Search, match: (p) => p.startsWith("/explore") || p.startsWith("/categories") || p.startsWith("/services") },
    { href: "/projects", label: "Projects", icon: Briefcase, match: (p) => p.startsWith("/projects") },
    { href: "/dashboard/messages", label: "Messages", icon: MessageCircle, match: (p) => p.startsWith("/dashboard/messages") },
    { href: "/dashboard", label: "Account", icon: UserRound, match: (p) => p.startsWith("/dashboard") && !p.startsWith("/dashboard/messages") },
  ];
  if (OPENING_SOON && !user?.isAdmin) return null;
  const tabs = withContent(all, has);
  const activeIndex = tabs.findIndex((t) => t.match(pathname));
  return (
    <nav aria-label="Main" className="tab-bar md:hidden">
      <ul className="relative grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        <span aria-hidden className="tab-glide" style={{ width: `${100 / tabs.length}%`, transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`, opacity: activeIndex < 0 ? 0 : 1 }} />
        {tabs.map((t) => {
          const active = t.match(pathname);
          return (
            <li key={t.label}>
              <Link href={t.href} aria-current={active ? "page" : undefined} className={`tab-bar-item ${active ? "is-active" : ""}`}>
                <span className="relative">
                  <t.icon size={22} strokeWidth={active ? 2.3 : 1.8} aria-hidden />
                  {t.label === "Messages" && unreadMsgs > 0 && (
                    <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#d92c22] px-1 text-[9px] font-bold text-white ring-2 ring-surface" aria-label={`${unreadMsgs} unread messages`}>{unreadMsgs > 9 ? "9+" : unreadMsgs}</span>
                  )}
                  {t.label === "Account" && unread > 0 && (
                    <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-[#d92c22] ring-2 ring-surface" aria-label={`${unread} unread notifications`} />
                  )}
                </span>
                <span className="text-[10.5px] font-medium">{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function WithPath({ has }: { has: HasContent }) {
  return <Bar pathname={usePathname()} has={has} />;
}

export function MobileTabBar({ has }: { has: HasContent }) {
  return (
    <Suspense fallback={null}>
      <WithPath has={has} />
    </Suspense>
  );
}
