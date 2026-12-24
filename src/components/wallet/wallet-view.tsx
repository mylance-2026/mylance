"use client";

import { useState } from "react";
import type { Db, User } from "@/lib/demo/store";
import { Choice } from "./parts";
import { EarningView } from "./earning-view";
import { SpendingView } from "./spending-view";

/** The wallet: a detailed side for money earned and a simpler side for money spent. People who do both get both. */
export function WalletView({ db, user }: { db: Db; user: User }) {
  const [now] = useState(() => new Date());
  const earns = user.isFreelancer || db.orders.some((o) => o.freelancerId === user.id);
  const spends = user.isClient || db.orders.some((o) => o.clientId === user.id);
  const [side, setSide] = useState<"earning" | "spending">(earns ? "earning" : "spending");
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Wallet</h1>
          <p className="mt-1 text-sm text-muted">{side === "earning" ? "What you earn, what is on its way and what it costs." : "What you spend and where your money is."}</p>
        </div>
        {earns && spends && <Choice label="Wallet side" options={[["earning", "Money I earn"], ["spending", "Money I spend"]] as const} value={side} onChange={setSide} />}
      </div>
      {side === "earning" ? <EarningView db={db} user={user} now={now} /> : <SpendingView db={db} user={user} now={now} />}
    </>
  );
}
