import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { BadgePercent } from "lucide-react";

export const metadata: Metadata = { title: "Pricing and fees", description: "Joining Mylance is free. Clients pay a 5% service fee with a European card or bank transfer. Freelancers pay 5%. Prices in euros.", alternates: { canonical: "/pricing" } };

export default function PricingPage() {
  return (
    <>
      <PageHeader eyebrow="Pricing" icon={BadgePercent} title="Pricing" subtitle="No subscription. A service fee applies to completed orders." />
      <div className="mx-auto grid max-w-[1440px] gap-4 px-4 sm:px-6 lg:px-12 py-10 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg font-semibold">Clients</h2>
          <p className="mt-2 text-3xl font-bold">5% <span className="text-base font-normal text-muted">service fee</span></p>
          <p className="mt-3 text-sm text-muted">Added to the agreed price at checkout. You always see the exact total before you pay. This is the price for projects of €60 or more, with a card issued in the European Economic Area or a euro bank transfer. The standard fee, for smaller projects and other cards, is 8%.</p>
          <p className="mt-3 text-sm text-muted">The fee is at least €3, or €4 when the price is under €20.</p>
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-semibold">Freelancers</h2>
          <p className="mt-2 text-3xl font-bold">5% <span className="text-base font-normal text-muted">service fee</span></p>
          <p className="mt-3 text-sm text-muted">Deducted from the agreed price of each order. You can withdraw your earnings 14 days after the client approves the work. Currency conversion and transfer fees on payouts are paid by the freelancer.</p>
        </section>
      </div>
      <p className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 text-sm text-muted">
        Example: on a €1,000 order, the client pays €1,050 (€1,080 with a card from outside Europe). The freelancer receives €950 either way, before payout costs. Rates are configurable and may change; the rate in force when an order is created is the one that applies to it.
      </p>
    </>
  );
}
