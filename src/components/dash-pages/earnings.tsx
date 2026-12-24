"use client";

import { useSession } from "@/lib/demo/store";
import { Loading } from "@/components/guards";
import { WalletView } from "@/components/wallet/wallet-view";

export default function Wallet() {
  const { db, user } = useSession();
  if (!db.ready || !user) return <Loading />;
  return <WalletView db={db} user={user} />;
}
