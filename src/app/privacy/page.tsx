import type { Metadata } from "next";
import { PageHeader, Prose } from "@/components/ui";
import { ShieldCheck } from "lucide-react";
import { OWNER } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Mylance collects, uses and protects your personal data.", alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="Legal" icon={ShieldCheck} title="Privacy Policy" subtitle="Last updated 14 December 2026." />
      <Prose>
        <p>The data controller for Mylance is {OWNER.legalName}, a sole trader registered in {OWNER.country} ({OWNER.registration}). We process personal data under the EU General Data Protection Regulation (GDPR). Contact: <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</p>
        <h2>Data we collect</h2>
        <ul>
          <li><strong>Account:</strong> name, email, username, country and your login credentials (stored hashed).</li>
          <li><strong>Profile:</strong> headline, biography, skills, languages and portfolio items you choose to publish.</li>
          <li><strong>Activity:</strong> orders, proposals, messages, reviews and support requests.</li>
          <li><strong>Payments:</strong> handled by our payment provider. We keep order amounts and payment status, not card numbers.</li>
        </ul>
        <h2>How we use it</h2>
        <p>To run the marketplace, process orders, prevent fraud and abuse, send service notifications and meet legal obligations. We do not sell personal data.</p>
        <p>Legal bases: performing our contract with you (your account, orders and messages), our legitimate interest in keeping the platform safe, and legal obligations (accounting and tax records).</p>
        <h2>Cookies</h2>
        <p>We only use cookies needed to keep you signed in and the site secure. We do not use advertising or tracking cookies.</p>
        <h2>Who sees it</h2>
        <p>Public profile content is visible to everyone. Messages and order details are visible only to the people involved and to staff reviewing a dispute or report. Service providers (hosting, payments, email) process data on our behalf.</p>
        <h2>Your controls</h2>
        <ul>
          <li>Edit your profile and portfolio in Settings.</li>
          <li>Delete your account in Settings (blocked while you have active orders).</li>
          <li>You can ask to access, correct, export or delete your data, or object to how it is used, by emailing <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>. We reply within one month.</li>
          <li>You can also complain to the French data protection authority, the CNIL (cnil.fr), or the authority in your own country.</li>
        </ul>
        <h2>Security and retention</h2>
        <p>Access is restricted by account and role. We keep account data while your account is open and delete it within 30 days after you delete your account. Order and payment records are kept for up to 10 years where accounting and tax law requires it.</p>
        <p>Our hosting provider (Hostinger) and database provider (Supabase) process data on our behalf. Some providers may store data outside the European Union; where they do, they use the safeguards required by the GDPR, such as standard contractual clauses.</p>
        <h2>Contact</h2>
        <p>{OWNER.name}, <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</p>
      </Prose>
    </>
  );
}
