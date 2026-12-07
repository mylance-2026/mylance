import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ContactForm } from "@/components/contact-form";
import { MessageCircle } from "lucide-react";

export const metadata: Metadata = { title: "Contact Mylance", description: "Questions about hiring or freelancing on Mylance? Send us a message and the team will reply by email.", alternates: { canonical: "/contact" } };

export default function Contact() {
  return (
    <>
      <PageHeader eyebrow="Support" icon={MessageCircle} chips={["Orders", "Accounts", "Payments"]} title="Contact" subtitle="Questions about orders, accounts or the platform." />
      <div className="mx-auto max-w-xl px-4 py-10"><ContactForm /></div>
    </>
  );
}
