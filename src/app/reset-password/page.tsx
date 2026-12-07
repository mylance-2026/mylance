import type { Metadata } from "next";
import { AuthBackdrop } from "@/components/auth-form";
import { ResetForm } from "@/components/reset-forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function Reset() {
  return (
    <div className="relative isolate mx-auto grid min-h-[calc(100svh-9rem)] max-w-md content-center px-4 py-14">
      <AuthBackdrop />
      <h1 className="rise text-3xl font-bold tracking-tight"><span className="text-gradient">Choose a new password</span></h1>
      <ResetForm />
    </div>
  );
}
