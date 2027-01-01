import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "@/components/reset-forms";
import Link from "next/link";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function Forgot() {
  return (
    <AuthShell title="Forgot it? No problem." text="We send you a link and you choose a new password.">
      <h2 className="text-center text-2xl font-bold tracking-tight">Reset your password</h2>
      <ForgotForm />
      <p className="mt-5 text-center text-sm"><Link href="/login" className="text-accent hover:underline">Back to log in</Link></p>
    </AuthShell>
  );
}
