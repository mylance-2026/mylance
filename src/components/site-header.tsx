"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Bell, Menu, MessageCircle, X } from "lucide-react";
import { Logo } from "./logo";
import { NAV } from "@/lib/site";
import { useSession } from "@/lib/demo/store";
import { logOut } from "@/lib/auth";
import { useResult } from "./toast";

/**
 * Three fixed columns (logo | links | account) so that nothing pushes into its neighbour when a
 * browser translates the labels into a longer language: the middle column shrinks and the links
 * stay on one line. Below xl the links move into the menu.
 */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { db, user, ready } = useSession();
  const router = useRouter();
  const toast = useResult();
  const unread = user ? db.notifs.filter((n) => n.userId === user.id && !n.read).length : 0;
  const unreadMsgs = user
    ? db.convs.filter((c) => c.a === user.id || c.b === user.id)
        .reduce((n, c) => n + c.messages.filter((m) => m.from !== user.id && (!c.reads[user.id] || m.at > c.reads[user.id])).length, 0)
    : 0;
  const out = async () => { toast(await logOut(), "Logged out."); setOpen(false); router.push("/"); };

  const account = !ready ? <span className="h-10 w-44" aria-hidden /> : user ? (
    <>
      <Link href="/dashboard/messages" className="glossy-pill relative grid h-10 w-10 shrink-0 place-items-center" aria-label={`Messages${unreadMsgs ? `, ${unreadMsgs} unread` : ""}`}>
        <MessageCircle size={16} aria-hidden />
        {unreadMsgs > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold">{unreadMsgs > 99 ? "99+" : unreadMsgs}</span>}
      </Link>
      <Link href="/dashboard/notifications" className="glossy-pill relative grid h-10 w-10 shrink-0 place-items-center" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
        <Bell size={16} aria-hidden />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold">{unread}</span>}
      </Link>
      <Link href="/dashboard" className="btn-secondary">Dashboard</Link>
      <button type="button" onClick={out} className="btn-primary">Log out</button>
    </>
  ) : (
    <>
      <Link href="/login" className="btn-secondary">Log in</Link>
      <Link href="/signup" className="btn-primary">Sign up</Link>
    </>
  );

  return (
    <header className={`liquid-glass glass-bar sticky top-3 z-40 mx-3 mt-3 transition-[border-radius] duration-500 ease-[cubic-bezier(.22,1,.36,1)] ${open ? "!rounded-[2rem]" : "!rounded-full"} md:mx-auto md:w-[calc(100%-3rem)] md:max-w-[1344px] lg:w-[calc(100%-6rem)]`}>
      <div className="grid h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 pl-7 pr-3 md:pl-8 md:pr-3">
        <Logo mark={false} />
        <nav aria-label="Primary" className="hidden min-w-0 justify-center overflow-hidden xl:flex">
          <Suspense fallback={<DesktopLinks path="" />}><WithPath>{(p) => <DesktopLinks path={p} />}</WithPath></Suspense>
        </nav>
        <div className="col-start-3 hidden items-center justify-end gap-2.5 xl:flex">{account}</div>
        <button
          type="button"
          className="col-start-3 justify-self-end rounded-full p-2 text-fg ring-1 ring-white/10 hover:bg-white/5 xl:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="swap mx-3 border-t border-white/10 px-2 pb-4 xl:hidden">
          <Suspense fallback={<MobileLinks path="" close={() => setOpen(false)} />}><WithPath>{(p) => <MobileLinks path={p} close={() => setOpen(false)} />}</WithPath></Suspense>
          <div className="flex flex-wrap items-center gap-3" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>{account}</div>
        </nav>
      )}
    </header>
  );
}

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Reads the current path; kept inside <Suspense> so pages can still be prerendered. */
function WithPath({ children }: { children: (path: string) => ReactNode }) {
  return <>{children(usePathname() ?? "")}</>;
}

function DesktopLinks({ path }: { path: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const [glide, setGlide] = useState<{ x: number; w: number } | null>(null);
  const [animate, setAnimate] = useState(false);
  const current = NAV.findIndex((n) => isActive(path, n.href));
  const target = hover ?? (current >= 0 ? current : null);

  // Measure the option the highlight should sit on; re-measure when the bar resizes.
  useLayoutEffect(() => {
    const place = () => {
      const el = target === null ? null : linkRefs.current[target];
      const list = listRef.current;
      if (!el || !list) return setGlide(null);
      const a = el.getBoundingClientRect();
      const b = list.getBoundingClientRect();
      setGlide({ x: a.left - b.left, w: a.width });
    };
    place();
    const ro = new ResizeObserver(place);
    if (listRef.current) ro.observe(listRef.current);
    return () => ro.disconnect();
  }, [target]);
  // Turn the sliding on after the first placement, so it never slides in from the left on load.
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <ul ref={listRef} onMouseLeave={() => setHover(null)} className="relative flex min-w-0 items-center gap-1 rounded-full bg-white/[0.04] p-1 ring-1 ring-white/5">
      <span
        aria-hidden
        className={`nav-glide ${target !== null && target === current ? "is-current" : ""} ${animate ? "" : "no-anim"}`}
        style={{ transform: `translateX(${glide?.x ?? 0}px)`, width: glide?.w ?? 0, opacity: glide ? 1 : 0 }}
      />
      {NAV.map((n, i) => {
        const on = i === current;
        const lit = i === target;
        return (
          <li key={n.href} className="relative min-w-0">
            <Link
              ref={(el) => { linkRefs.current[i] = el; }}
              href={n.href}
              aria-current={on ? "page" : undefined}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className={`relative block truncate rounded-full px-3.5 py-1.5 text-sm transition-colors duration-300 ${lit || on ? "text-fg" : "text-muted"}`}
            >
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function MobileLinks({ path, close }: { path: string; close: () => void }) {
  return (
    <ul className="grid gap-1 py-3 sm:grid-cols-2">
      {NAV.map((n) => {
        const on = isActive(path, n.href);
        return (
          <li key={n.href}>
            <Link href={n.href} onClick={close} aria-current={on ? "page" : undefined}
              className={`block rounded-2xl px-4 py-3 ${on ? "bg-primary/20 text-fg" : "text-fg hover:bg-white/5"}`}>
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
