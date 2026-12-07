import type { Metadata } from "next";
import { AuthBackdrop } from "@/components/auth-form";
import { ForgotForm } from "@/components/reset-forms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function Forgot() {
  return (
    <div className="relative isolate mx-auto grid min-h-[calc(100svh-9rem)] max-w-md content-center px-4 py-14">
      <AuthBackdrop />
      <h1 className="rise text-3xl font-bold tracking-tight"><span className="text-gradient">Reset your password</span></h1>
      <p className="rise mt-2 text-sm text-muted" style={{ ["--d" as string]: 1 }}>Enter your email and we will send a reset link.</p>
      <ForgotForm />
    </div>
  );
}
