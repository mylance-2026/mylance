import { ProfileForm } from "@/components/profile-form";
import { TwoStepSettings } from "@/components/two-step";

export default function Settings() {
  return (
    <>
      <h1 className="mb-6 page-title">Settings</h1>
      <ProfileForm />
      <TwoStepSettings />
    </>
  );
}

// Behind the client-side session guard; cannot be part of the prerendered app shell.
export const instant = false;
