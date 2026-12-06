import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectDetail } from "@/components/project-forms";
import { Loading } from "@/components/guards";
import { publicProject, snippet } from "@/lib/server/public-data";

export async function generateMetadata({ params }: PageProps<"/projects/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = await publicProject(id);
  if (!p) return { title: "Project", robots: { index: false } };
  const budget = p.maxMinor > 0 ? ` Budget €${(p.minMinor / 100).toFixed(0)}–€${(p.maxMinor / 100).toFixed(0)}.` : "";
  const description = snippet(`${p.description}${budget}`);
  return { title: `${p.title} — freelance project`, description, alternates: { canonical: `/projects/${p.id}` }, openGraph: { url: `/projects/${p.id}`, title: p.title, description } };
}

async function Inner({ params }: { params: PageProps<"/projects/[id]">["params"] }) {
  const { id } = await params;
  return <ProjectDetail id={id} />;
}

export default function Page(props: PageProps<"/projects/[id]">) {
  return <Suspense fallback={<div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 py-10"><Loading /></div>}><Inner params={props.params} /></Suspense>;
}
