import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES } from "@/lib/site";
import { PageHeader } from "@/components/ui";
import { ExploreClient } from "@/app/explore/explore-client";
import { CATEGORY_COPY, categoryFaq } from "@/lib/seo-content";
import { SITE_URL, jsonLd } from "@/lib/server/public-data";

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = CATEGORIES.find((x) => x.slug === slug);
  return c
    ? {
        title: CATEGORY_COPY[c.slug]?.headline ?? `${c.name} freelancers`,
        description: `${CATEGORY_COPY[c.slug]?.headline ?? `Hire ${c.name.toLowerCase()} freelancers`} on Mylance. ${c.blurb} Fixed prices, protected payments, pay in your currency.`,
        alternates: { canonical: `/categories/${c.slug}` },
      }
    : { title: "Category" };
}

export default async function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  const c = CATEGORIES.find((x) => x.slug === slug);
  if (!c) notFound();
  const copy = CATEGORY_COPY[c.slug];
  const faq = categoryFaq(c.name);
  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Mylance", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Categories", item: `${SITE_URL}/categories` },
        { "@type": "ListItem", position: 3, name: c.name, item: `${SITE_URL}/categories/${c.slug}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <PageHeader eyebrow={c.name} icon={c.icon} title={copy?.headline ?? c.name} subtitle={copy?.intro ?? c.blurb} />
      <ExploreClient initialCategory={c.slug} />
      {copy && (
        <section aria-labelledby="cat-about" className="mx-auto mt-20 grid max-w-[1440px] gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-12">
          <div>
            <h2 id="cat-about" className="text-3xl font-bold md:text-4xl">What you can hire for</h2>
            <p className="mt-4 text-lg text-muted">{c.blurb}</p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {copy.skills.map((s) => (
                <li key={s} className="rounded-full bg-white/[0.07] px-4 py-2 text-sm">{s}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-3xl font-bold md:text-4xl">Questions</h2>
            <div className="mt-6 space-y-3">
              {faq.map((f) => (
                <details key={f.q} className="card group p-5">
                  <summary className="cursor-pointer list-none font-semibold marker:hidden">{f.q}</summary>
                  <p className="mt-3 text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
