import type { Metadata } from "next";
import { PageHeader, Prose } from "@/components/ui";
import { ScrollText } from "lucide-react";
import { OWNER } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of Service", description: "The terms for using Mylance as a client or freelancer: orders, fees, payments, payouts and disputes.", alternates: { canonical: "/terms" } };

export default function Terms() {
  return (
    <>
      <PageHeader eyebrow="Legal" icon={ScrollText} title="Terms of Service" subtitle="Last updated 1 January 2027." />
      <Prose>
        <p>Mylance (mylance.in) is run by {OWNER.legalName}, a sole trader registered in {OWNER.country} ({OWNER.registration}). By creating an account or using the site you agree to these terms. Questions: <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</p>
        <h2>1. The service</h2>
        <p>Mylance is an online marketplace where clients hire freelancers through fixed-price services or posted projects. Mylance provides the platform; the contract for the work is between the client and the freelancer.</p>
        <h2>2. Accounts</h2>
        <ul>
          <li>You must provide accurate information and keep your credentials secure.</li>
          <li>You are responsible for activity on your account.</li>
          <li>We may suspend accounts that break these terms or the Community Guidelines.</li>
        </ul>
        <h2>3. Orders, fees and payments</h2>
        <ul>
          <li>The price, any client fee and the total are shown before you pay. Fees are recorded with each order and do not change after the order is placed.</li>
          <li>The client service fee is 8% of the price. It is reduced to 5% when the client pays with a card issued in the European Economic Area or by euro bank transfer. The standard fee is at least €5; the reduced fee is at least €3, or €4 when the price is under €20. The exact total is shown before the payment is confirmed.</li>
          <li>Freelancers see the platform fee deducted from their earnings before they accept work.</li>
          <li>Payments are processed by a third-party payment provider. Mylance does not store card details. Card payments are being switched on; until then, orders cannot be paid on the site.</li>
          <li>Prices are set in euros (EUR). Amounts shown in another currency are estimates. You pay in euros; if your account uses another currency, your bank converts the payment and may charge for it.</li>
          <li>Freelancer balances are kept in euros. Payouts are sent in the freelancer&apos;s currency; transfer and currency conversion fees are deducted from the amount paid out.</li>
        </ul>
        <h2>4. Delivery, revisions and completion</h2>
        <p>Freelancers deliver work through the order page. Clients may approve the delivery or request revisions up to the number included in the package. Approval completes the order and releases earnings to the freelancer&apos;s balance.</p>
        <p>Files shared on an order are deleted 7 days after the order is completed, cancelled or refunded. Both sides must download what they want to keep before then; deleted files cannot be recovered.</p>
        <h2>5. Cancellations, refunds and disputes</h2>
        <ul>
          <li>An unpaid order can be cancelled by the client at any time.</li>
          <li>On a paid order, either party can request cancellation. If you cannot agree, either party can open a dispute and Mylance staff will review it.</li>
          <li>Dispute outcomes may include completing the order, cancelling it or refunding the client.</li>
        </ul>
        <h2>6. Content and intellectual property</h2>
        <p>You keep ownership of what you create and upload. You give Mylance permission to display your profile, services and portfolio on the platform. Ownership of delivered work passes as agreed between client and freelancer.</p>
        <h2>7. Prohibited conduct</h2>
        <p>See the Community Guidelines. Taking payments outside the platform to avoid fees, fake reviews and illegal services are not allowed.</p>
        <h2>8. Liability</h2>
        <p>Mylance provides the platform &quot;as is&quot;. Freelancers are independent and are responsible for the work they deliver; clients are responsible for the briefs and materials they provide. To the extent the law allows, Mylance is not liable for indirect losses such as lost profits or data, and its total liability for an order is limited to the fees Mylance received for that order. Nothing in these terms limits liability that cannot be limited by law, or the rights consumers have under the law of the country where they live.</p>
        <h2>9. Governing law</h2>
        <p>These terms are governed by French law. If you are a consumer, you also keep the protection of the mandatory laws of the country where you live, and you can bring a claim in the courts there.</p>
        <h2>10. Changes and contact</h2>
        <p>We may update these terms and will tell users about material changes before they apply. Contact: <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</p>
      </Prose>
    </>
  );
}
