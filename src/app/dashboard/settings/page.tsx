import { ProfileForm } from "@/components/profile-form";
import { TwoStepSettings } from "@/components/two-step";
import { ChevronDown, Settings2 } from "lucide-react";
import { LookOptions } from "@/components/look-panel";
import { PageBand } from "@/components/page-band";

export default function Settings() {
  return (
    <>
      <PageBand icon={Settings2} title="Settings" subtitle="Your profile, your colours and your security." />
      <details className="card group mb-6 p-6">
        <summary className="flex items-center justify-between font-semibold">Themes and appearance <ChevronDown size={18} className="text-muted group-open:rotate-180" aria-hidden /></summary>
        <div className="mt-5"><LookOptions /></div>
      </details>
      <ProfileForm />
      <TwoStepSettings />
    </>
  );
}

// Behind the client-side session guard; cannot be part of the prerendered app shell.
export const instant = false;
