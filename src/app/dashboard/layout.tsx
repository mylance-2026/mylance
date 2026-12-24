import type { Metadata } from "next";
import { DashboardNav } from "@/components/dashboard-nav";
import { RequireAuth } from "@/components/guards";

// Everything here is behind a client-side session guard, so it cannot be prerendered into the app shell.
export const instant = false;

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="is-app mx-auto grid max-w-[1440px] gap-5 px-4 py-4 sm:px-6 md:py-6 lg:px-12 md:grid-cols-[230px_minmax(0,1fr)] md:gap-8">
      <DashboardNav />
      <div className="min-w-0"><RequireAuth>{children}</RequireAuth></div>
    </div>
  );
}
