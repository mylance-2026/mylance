import type { Metadata } from "next";
import { Suspense } from "react";
import { FreelancerProfile } from "@/components/freelancer-profile";
import { Loading } from "@/components/guards";
import { SITE_URL, jsonLd, publicProfile, snippet } from "@/lib/server/public-data";

export async function generateMetadata({ params }: PageProps<"/freelancers/[username]">): Promise<Metadata> {
  const { username } = await params;
  const p = await publicProfile(username);
  if (!p) return { title: "Freelancer profile", robots: { index: false } };
  const description = snippet([p.headline, p.bio, p.skills.length ? `Skills: ${p.skills.slice(0, 8).join(", ")}.` : ""].filter(Boolean).join(". ") || `${p.name} on Mylance.`);
  return {
    title: `${p.name}${p.headline ? ` — ${p.headline}` : ""}`,
    description,
    alternates: { canonical: `/freelancers/${p.username}` },
    robots: p.isFreelancer ? undefined : { index: false },
    openGraph: { type: "profile", url: `/freelancers/${p.username}`, title: p.name, description, ...(p.avatar ? { images: [{ url: p.avatar }] } : {}) },
  };
}

async function Inner({ params }: { params: PageProps<"/freelancers/[username]">["params"] }) {
  const { username } = await params;
  const p = await publicProfile(username);
  const data = p && {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${SITE_URL}/freelancers/${p.username}`,
    dateModified: p.updatedAt,
    mainEntity: {
      "@type": "Person", name: p.name, alternateName: p.username, ...(p.headline ? { jobTitle: p.headline } : {}),
      ...(p.bio ? { description: snippet(p.bio, 500) } : {}), ...(p.avatar ? { image: p.avatar } : {}),
      ...(p.skills.length ? { knowsAbout: p.skills } : {}), ...(p.country ? { address: { "@type": "PostalAddress", addressCountry: p.country } } : {}),
    },
  };
  return (
    <>
      {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />}
      <FreelancerProfile username={username} />
    </>
  );
}

export default function Page(props: PageProps<"/freelancers/[username]">) {
  return <Suspense fallback={<div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 py-10"><Loading /></div>}><Inner params={props.params} /></Suspense>;
}
