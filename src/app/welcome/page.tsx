import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EarlyHome } from "@/components/early";
import { OPENING_SOON } from "@/lib/opening";

export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };

/** The page of an account before the opening (see lib/opening.ts). Afterwards, old links lead to the site itself. */
export default function Welcome() {
  if (!OPENING_SOON) redirect("/home");
  return <EarlyHome />;
}
