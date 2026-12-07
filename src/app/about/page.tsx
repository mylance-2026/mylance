import type { Metadata } from "next";
import { PageHeader, Prose } from "@/components/ui";
import { Sparkles } from "lucide-react";

export const metadata: Metadata = { title: "About Mylance", description: "Mylance bridges skilled freelancers in India and clients worldwide, so great work is paid fairly. Connect, grow, succeed.", alternates: { canonical: "/about" } };

export default function About() {
  return (
    <>
      <PageHeader eyebrow="Our story" icon={Sparkles} chips={["Connect", "Grow", "Succeed"]} title="About Mylance" />
      <Prose>
        <p>Mylance makes it easier for businesses to discover skilled professionals, hire confidently, manage projects and pay through a transparent marketplace.</p>
        <h2>What we believe</h2>
        <ul>
          <li>Pricing and fees should be clear before anyone commits.</li>
          <li>Reviews should come only from real, completed work.</li>
          <li>Private project files and conversations should stay private.</li>
        </ul>
      </Prose>
    </>
  );
}
