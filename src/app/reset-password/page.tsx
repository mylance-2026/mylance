import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ResetForm } from "@/components/reset-forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function Reset() {
  return (
    <AuthShell title="Almost done." text="Pick a password you do not use anywhere else.">
      <h2 className="text-center text-2xl font-bold tracking-tight">Choose a new password</h2>
      <ResetForm />
    </AuthShell>
  );
}
