import type { Metadata } from "next";
import { RequireAuth } from "@/components/guards";
import { ProfileForm } from "@/components/profile-form";
import { UserRound } from "lucide-react";
import { PageBand } from "@/components/page-band";

export const metadata: Metadata = { title: "Set up your profile", robots: { index: false } };

export default function Onboarding() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
      <PageBand icon={UserRound} title="Set up your profile" subtitle="You can change any of this later in Settings." />
      <RequireAuth><ProfileForm onboarding /></RequireAuth>
    </div>
  );
}
