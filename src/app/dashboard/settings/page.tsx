import { ProfileForm } from "@/components/profile-form";
import { TwoStepSettings } from "@/components/two-step";
import { NewsChoice } from "@/components/early";
import { ChevronDown } from "lucide-react";
import { LookOptions } from "@/components/look-panel";

export default function Settings() {
  return (
    <>
      <h1 className="mb-6 page-title">Settings</h1>
      <details className="card group mb-6 p-6">
        <summary className="flex items-center justify-between font-semibold">Themes and appearance <ChevronDown size={18} className="text-muted group-open:rotate-180" aria-hidden /></summary>
        <div className="mt-5"><LookOptions /></div>
      </details>
      <ProfileForm />
      <section className="card mt-6 p-6"><NewsChoice /></section>
      <TwoStepSettings />
    </>
  );
}

// Behind the client-side session guard; cannot be part of the prerendered app shell.
export const instant = false;
