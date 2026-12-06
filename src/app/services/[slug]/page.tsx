import type { Metadata } from "next";
import { Suspense } from "react";
import { ServiceDetail } from "@/components/service-detail";
import { Loading } from "@/components/guards";
import { CATEGORIES } from "@/lib/site";
import { SITE_URL, jsonLd, publicService, snippet } from "@/lib/server/public-data";

export async function generateMetadata({ params }: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const s = await publicService(slug);
  if (!s) return { title: "Service", robots: { index: false } };
  const category = CATEGORIES.find((c) => c.slug === s.category)?.name;
  const price = s.priceMinor != null ? ` From €${(s.priceMinor / 100).toFixed(0)}.` : "";
  const description = snippet(`${s.description}${price}`);
  return {
    title: `${s.title}${s.seller ? ` by ${s.seller.name}` : ""}${category ? ` · ${category}` : ""}`,
    description,
    alternates: { canonical: `/services/${s.slug}` },
    openGraph: { type: "website", url: `/services/${s.slug}`, title: s.title, description, ...(s.cover ? { images: [{ url: s.cover }] } : {}) },
  };
}

async function Inner({ params }: { params: PageProps<"/services/[slug]">["params"] }) {
  const { slug } = await params;
  const s = await publicService(slug);
  const data = s && {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.title,
    description: snippet(s.description, 500),
    url: `${SITE_URL}/services/${s.slug}`,
    serviceType: CATEGORIES.find((c) => c.slug === s.category)?.name,
    ...(s.cover ? { image: s.cover } : {}),
    ...(s.seller ? { provider: { "@type": "Person", name: s.seller.name, url: `${SITE_URL}/freelancers/${s.seller.username}` } } : {}),
    ...(s.priceMinor != null ? { offers: { "@type": "Offer", price: (s.priceMinor / 100).toFixed(2), priceCurrency: s.currency, url: `${SITE_URL}/services/${s.slug}` } } : {}),
  };
  return (
    <>
      {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />}
      <ServiceDetail slug={slug} />
    </>
  );
}

export default function ServicePage(props: PageProps<"/services/[slug]">) {
  return <Suspense fallback={<div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 py-10"><Loading /></div>}><Inner params={props.params} /></Suspense>;
}
