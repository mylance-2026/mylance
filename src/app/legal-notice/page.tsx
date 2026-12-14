import type { Metadata } from "next";
import { PageHeader, Prose } from "@/components/ui";
import { Landmark } from "lucide-react";
import Link from "next/link";
import { OWNER } from "@/lib/site";

export const metadata: Metadata = { title: "Legal notice", description: "Who publishes and hosts Mylance.", alternates: { canonical: "/legal-notice" } };

export default function LegalNotice() {
  return (
    <>
      <PageHeader eyebrow="Legal" icon={Landmark} title="Legal notice" subtitle="Who runs and hosts this website." />
      <Prose>
        <h2>Publisher</h2>
        <p>Mylance (mylance.in) is published by {OWNER.legalName}, entrepreneur individuel (sole trader), trade name Mylance, {OWNER.country}.<br />Registration: {OWNER.registration}<br />Email: <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a></p>
        <p>Publication director: {OWNER.name}.</p>
        <h2>Hosting</h2>
        <p>Hostinger International Ltd, 61 Lordou Vironos Street, 6023 Larnaca, Cyprus.</p>
        <h2>More</h2>
        <p>See also the <Link href="/terms">Terms of Service</Link> and the <Link href="/privacy">Privacy Policy</Link>.</p>
      </Prose>
    </>
  );
}
