import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { PageBand } from "@/components/page-band";
import { ForgotForm } from "@/components/reset-forms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function Forgot() {
  return (
    <div className="mx-auto max-w-xl px-4 py-4 md:py-10">
      <PageBand icon={KeyRound} title="Reset your password" subtitle="Enter your email and we will send a reset link." />
      <ForgotForm />
    </div>
  );
}
