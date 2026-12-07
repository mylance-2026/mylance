import type { ReactNode } from "react";

/** Wraps every page so each navigation fades and rises in smoothly. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
