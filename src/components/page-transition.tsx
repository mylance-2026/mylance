import { ViewTransition, type ReactNode } from "react";

/**
 * Used as template.tsx, so it is new on every page change: the old page fades away and the new one
 * glides in. Browsers without view transitions get a plain, short fade instead (see globals.css).
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition enter="page-in" exit="page-out" default="none"><div className="page-enter">{children}</div></ViewTransition>;
}
