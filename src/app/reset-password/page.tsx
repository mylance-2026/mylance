import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { PageBand } from "@/components/page-band";
import { ResetForm } from "@/components/reset-forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function Reset() {
  return (
    <div className="mx-auto max-w-xl px-4 py-4 md:py-10">
      <PageBand icon={KeyRound} title="Choose a new password" subtitle="Make it long and only for Mylance." />
      <ResetForm />
    </div>
  );
}
