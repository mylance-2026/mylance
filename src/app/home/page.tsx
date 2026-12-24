import type { Metadata } from "next";
import { RequireAuth } from "@/components/guards";
import { HomeFeed } from "@/components/home-feed";

// Behind a client-side session guard, so it cannot be prerendered into the app shell.
export const instant = false;

export const metadata: Metadata = { title: "Home", robots: { index: false, follow: false } };

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 md:pt-14 lg:px-12">
      <RequireAuth><HomeFeed /></RequireAuth>
    </div>
  );
}
