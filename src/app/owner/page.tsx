import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: false } };

/** The owner's way in while the site is closed (see lib/opening.ts). */
export default function OwnerLogin() {
  return <AuthForm mode="login" loginOnly />;
}
