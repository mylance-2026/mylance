"use client";

import { PackageSearch } from "lucide-react";
import { isPublic } from "@/lib/data";
import { useDb } from "@/lib/demo/store";
import { EmptyState } from "./ui";
import { ServiceCard } from "./cards";
import { Loading } from "./guards";

export function FeaturedServices() {
  const db = useDb();
  if (!db.ready) return <Loading />;
  const rows = db.services.filter(isPublic).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  if (rows.length === 0)
    return <EmptyState icon={PackageSearch} title="Be one of the first freelancers on Mylance" body="New services are shown here first. Publish yours today and reach clients around the world, paid in your own currency." action={{ href: "/signup?role=freelancer", label: "Publish your first service" }} />;
  return <ul data-no-reveal className="swipe swipe-s grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((s) => <li key={s.id}><ServiceCard s={s} seller={db.users.find((u) => u.id === s.sellerId)} /></li>)}</ul>;
}
