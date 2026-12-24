"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { PageBand } from "@/components/page-band";
import { useSession } from "@/lib/demo/store";
import { balanceOf } from "@/lib/data";
import { money } from "@/lib/format";
import { BASE_CURRENCY } from "@/lib/domain/money";
import { Loading } from "@/components/guards";

export default function Overview() {
  const { db, user } = useSession();
  if (!db.ready || !user) return <Loading />;
  const orders = db.orders.filter((o) => o.clientId === user.id || o.freelancerId === user.id);
  const active = orders.filter((o) => ["pending_payment", "payment_confirmed", "in_progress", "delivered", "revision_requested", "disputed"].includes(o.status)).length;
  const myServices = db.services.filter((s) => s.sellerId === user.id).length;
  const myProjects = db.projects.filter((p) => p.ownerId === user.id).length;
  const unread = db.notifs.filter((n) => n.userId === user.id && !n.read).length;
  const bal = balanceOf(db, user.id);
  const stats: [string, string][] = [["Active orders", String(active)], ["Completed orders", String(orders.filter((o) => o.status === "completed").length)], ["My services", String(myServices)], ["My projects", String(myProjects)], ["Unread notifications", String(unread)], [`Available balance (${BASE_CURRENCY})`, money(bal.available, BASE_CURRENCY)]];
  const profileDone = Boolean(user.headline && user.skills.length && user.country);
  return (
    <>
      <PageBand icon={LayoutDashboard} title={`Welcome, ${user.name}`} subtitle="Here is where things stand." />
      {!profileDone && <p className="card mb-6 p-4 text-sm">Complete your profile (headline, skills and country) to stand out. <Link className="text-accent hover:underline" href="/dashboard/settings">Open settings</Link></p>}
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{stats.map(([k, v]) => <li key={k} className="card p-4 sm:p-5"><p className="text-sm text-muted">{k}</p><p className="mt-2 text-2xl font-bold">{v}</p></li>)}</ul>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/explore" className="btn-primary">Explore services</Link>
        <Link href="/projects/new" className="btn-secondary">Start a project</Link>
        <Link href="/dashboard/services/new" className="btn-secondary">Create a service</Link>
        <Link href="/projects" className="btn-secondary">Browse projects</Link>
      </div>
    </>
  );
}
