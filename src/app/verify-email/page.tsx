import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { LIVE } from "@/lib/backend";
import { MailCheck } from "lucide-react";

export const metadata: Metadata = { title: "Verify your email", robots: { index: false } };

export default function VerifyEmailPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <PageHeader eyebrow="Account" icon={MailCheck} title="Verify your email" subtitle={LIVE ? "Open the link we sent to finish creating your account." : "Email verification needs the backend, which is not connected in this preview."} />
      <div className="card mt-6 space-y-3 p-6 text-sm text-muted">
        {LIVE ? (
          <>
            <p>After you sign up, we email you a confirmation link. Opening it activates your account and signs you in.</p>
            <p>The link works once. If it has expired, log in and we will tell you what to do, or sign up again with the same email to get a new one.</p>
            <Link href="/login" className="btn-primary inline-flex">Go to login</Link>
          </>
        ) : (
          <>
            <p>In local preview mode accounts are active immediately, so no verification is needed.</p>
            <Link href="/dashboard" className="btn-primary inline-flex">Continue to dashboard</Link>
          </>
        )}
      </div>
    </main>
  );
}
