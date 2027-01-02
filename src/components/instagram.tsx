import type { ReactNode } from "react";
import { INSTAGRAM } from "@/lib/opening";

/** Button to Mylance's Instagram, where the opening is announced. */
export function InstagramLink({ className = "btn-primary", children = "Follow us on Instagram" }: { className?: string; children?: ReactNode }) {
  return (
    <a href={INSTAGRAM.url} target="_blank" rel="noopener noreferrer" className={className}>
      <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2" y="2" width="20" height="20" rx="5.5" /><circle cx="12" cy="12" r="4.2" /><path d="M17.5 6.5h.01" />
      </svg>
      {children}
    </a>
  );
}
