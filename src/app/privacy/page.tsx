import type { Metadata } from "next";
import { PageHeader, Prose } from "@/components/ui";
import { StatsOptOut } from "@/components/visitor-stats";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Mylance collects, uses and protects your personal data.", alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="Legal" icon={ShieldCheck} title="Privacy Policy" subtitle="Draft for legal review. Not final until approved by a qualified lawyer." />
      <Prose>
        <p><strong>Draft.</strong> This describes the data Mylance is designed to handle. It has not been reviewed by legal counsel. The controller&apos;s legal name, address, retention periods and applicable laws (for example GDPR, UK GDPR, India&apos;s DPDP Act, CCPA) must be completed before launch.</p>
        <h2>Data we collect</h2>
        <ul>
          <li><strong>Account:</strong> name, email, username, country and your login credentials (stored hashed).</li>
          <li><strong>Profile:</strong> headline, biography, skills, languages and portfolio items you choose to publish.</li>
          <li><strong>Activity:</strong> orders, proposals, messages, reviews and support requests.</li>
          <li><strong>Payments:</strong> handled by our payment provider. We keep order amounts and payment status, not card numbers.</li>
        </ul>
        <h2>How we use it</h2>
        <p>To run the marketplace, process orders, prevent fraud and abuse, send service notifications and meet legal obligations. We do not sell personal data.</p>
        <h2>Visitor statistics</h2>
        <p>We count visits to improve the site, using our own counter. It sets no cookies and stores only daily totals: the page, the site or link you came from, phone or computer, and whether the visit looks like a person or a bot. We do not store your IP address or anything that could identify you, and we share these totals with nobody. They are deleted after 25 months.</p>
        <p>We respect your browser&apos;s &ldquo;Do Not Track&rdquo; and Global Privacy Control settings, and you can switch the counting off here:</p>
        <StatsOptOut />
        <h2>Who sees it</h2>
        <p>Public profile content is visible to everyone. Messages and order details are visible only to the people involved and to staff reviewing a dispute or report. Service providers (hosting, payments, email) process data on our behalf.</p>
        <p>Files shared on an order are deleted 7 days after the order ends.</p>
        <h2>Your controls</h2>
        <ul>
          <li>Edit your profile and portfolio in Settings.</li>
          <li>Delete your account in Settings (blocked while you have active orders).</li>
          <li>Data export and requests under privacy law: [process to be added before launch].</li>
        </ul>
        <h2>Security and retention</h2>
        <p>Access is restricted by account and role. Financial records may be kept after account deletion where the law requires. [Retention periods to be added.]</p>
        <h2>Contact</h2>
        <p>[Privacy contact to be added.]</p>
      </Prose>
    </>
  );
}
