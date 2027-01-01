import type { Metadata } from "next";
import { PageHeader, Prose } from "@/components/ui";
import { StatsOptOut } from "@/components/visitor-stats";
import { ShieldCheck } from "lucide-react";
import { OWNER } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Mylance collects, uses and protects your personal data.", alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="Legal" icon={ShieldCheck} title="Privacy Policy" subtitle="Last updated 1 January 2027." />
      <Prose>
        <p>The data controller for Mylance is {OWNER.legalName}, a sole trader registered in {OWNER.country} ({OWNER.registration}). We process personal data under the EU General Data Protection Regulation (GDPR). Contact: <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</p>
        <h2>Data we collect</h2>
        <ul>
          <li><strong>Account:</strong> name, email, username, country and your login credentials (stored hashed).</li>
          <li><strong>Profile:</strong> headline, biography, skills, kinds of work, languages and portfolio items you choose to publish.</li>
          <li><strong>Activity:</strong> orders, proposals, messages, reviews and support requests.</li>
          <li><strong>Payments:</strong> handled by our payment provider. We keep order amounts and payment status, not card numbers.</li>
          <li><strong>Payout details (freelancers):</strong> the name, account number, bank code and country, or the Wise or Payoneer email, where you want to be paid. Only you and the Mylance staff who send payouts can see them. A copy stays with each payout as an accounting record.</li>
        </ul>
        <h2>How we use it</h2>
        <p>To run the marketplace, process orders, prevent fraud and abuse, send service notifications and meet legal obligations. We do not sell personal data.</p>
        <p>Legal bases: performing our contract with you (your account, orders and messages), our legitimate interest in keeping the platform safe and improving it, and legal obligations (accounting and tax records).</p>
        <h2>Protection against scams</h2>
        <p>An automatic filter checks messages and published texts for signs of a scam, such as payment details, fake Mylance links or requests for a code. A message that breaks the rules is not sent. When the filter sees such a sign, staff can read a short extract (300 characters at most), never the whole conversation. When someone reports you in a conversation, the last 30 messages are sent to staff with the report. Only a person can suspend an account, except when the mailbox of a suspended account signs up again. After six refused messages in a day, sending is paused until the next day. If you think we got it wrong, write to us and a person will look at it.</p>
        <p>Extracts are deleted after one year. If an account is suspended, we keep a coded fingerprint of its email address so the same person cannot simply sign up again.</p>
        <h2>Cookies and browser storage</h2>
        <p>We only use cookies needed to keep you signed in and the site secure. Your colour theme and display choices are saved in your own browser, not on our servers. We do not use advertising or tracking cookies.</p>
        <h2>Visitor statistics</h2>
        <p>We count visits to improve the site, using our own counter. It sets no cookies and stores only daily totals: the page, the site or link you came from, phone or computer, and whether the visit looks like a person or a bot. We do not store your IP address or anything that could identify you, and we share these totals with nobody. They are deleted after 25 months.</p>
        <p>We respect your browser&apos;s &ldquo;Do Not Track&rdquo; and Global Privacy Control settings, and you can switch the counting off here:</p>
        <StatsOptOut />
        <h2>Who sees it</h2>
        <p>Public profile content is visible to everyone. Messages and order details are visible only to the people involved and to staff reviewing a dispute or report.</p>
        <p>These providers process data on our behalf: Hostinger (website hosting and email), Supabase (database and file storage, hosted in Australia), Stripe (card payments) and Wise or Payoneer (payouts to freelancers). Transfers outside the European Union are covered by the standard contractual clauses in these providers&apos; data processing agreements.</p>
        <p>Files shared on an order are deleted 7 days after the order ends.</p>
        <h2>Your controls</h2>
        <ul>
          <li>Edit your profile and portfolio in Settings.</li>
          <li>Delete your account in Settings (blocked while you have active orders).</li>
          <li>You can ask to access, correct, export or delete your data, or object to how it is used, by emailing <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>. We reply within one month.</li>
          <li>You can also complain to the French data protection authority, the CNIL (cnil.fr), or the authority in your own country.</li>
        </ul>
        <h2>Security and retention</h2>
        <p>Access is restricted by account and role, and accounts can turn on two-step login. We keep account data while your account is open and delete it within 30 days after you delete your account. Order and payment records are kept for up to 10 years where accounting and tax law requires it. Order files are deleted 7 days after the order ends, and visitor totals after 25 months.</p>
        <h2>Contact</h2>
        <p>{OWNER.legalName}, <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</p>
      </Prose>
    </>
  );
}
