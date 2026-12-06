"use client";

import { useSession } from "@/lib/demo/store";
import { useLocalEstimate } from "@/lib/fx";

/** A small "≈ ₹9,150" under a EUR price, in the visitor's own currency; nothing when it is EUR or unknown. */
export function LocalPrice({ eurMinor, className = "text-xs text-muted" }: { eurMinor: number; className?: string }) {
  const { user } = useSession();
  const estimate = useLocalEstimate(eurMinor, user?.country);
  return estimate ? <span className={className}>{estimate}</span> : null;
}
