import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ExploreClient } from "./explore-client";
import { Search } from "lucide-react";

export const metadata: Metadata = { title: "Explore freelance services", description: "Browse fixed-price services from skilled freelancers in India: web development, design, writing, marketing, video and more. Compare packages, prices and delivery times.", alternates: { canonical: "/explore" } };

export default function ExplorePage() {
  return (
    <>
      <PageHeader eyebrow="Marketplace" icon={Search} chips={["Design", "Development", "Writing"]} title="Explore services" subtitle="Search and filter published services from freelancers." />
      <ExploreClient />
    </>
  );
}
