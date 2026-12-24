"use client";

import { useState } from "react";
import { Wallet } from "lucide-react";
import { PageBand } from "@/components/page-band";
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
      <PageBand icon={Wallet} title="Wallet" subtitle={side === "earning" ? "What you earn, what is on its way and what it costs." : "What you spend and where your money is."}
        actions={earns && spends && <Choice label="Wallet side" options={[["earning", "Money I earn"], ["spending", "Money I spend"]] as const} value={side} onChange={setSide} />} />
      {side === "earning" ? <EarningView db={db} user={user} now={now} /> : <SpendingView db={db} user={user} now={now} />}
    </>
  );
}
