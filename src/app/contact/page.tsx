import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ContactForm } from "@/components/contact-form";
import { MessageCircle } from "lucide-react";
import { OWNER } from "@/lib/site";

export const metadata: Metadata = { title: "Contact Mylance", description: "Questions about hiring or freelancing on Mylance? Send us a message and the team will reply by email.", alternates: { canonical: "/contact" } };

export default function Contact() {
  return (
    <>
      <PageHeader eyebrow="Support" icon={MessageCircle} title="Contact" subtitle="Questions about orders, accounts or the platform." />
      <div className="mx-auto max-w-xl px-4 py-10">
        <ContactForm />
        <p className="mt-6 text-center text-sm text-muted">Prefer email? Write to <a className="copyable font-medium text-fg underline underline-offset-4" href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</p>
      </div>
    </>
  );
}
