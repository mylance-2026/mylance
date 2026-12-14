import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hire skilled, affordable freelancers",
  description: "Browse profiles of skilled freelancers with competitive rates: developers, designers, writers, marketers and more.",
  alternates: { canonical: "/freelancers" },
};

export default function FreelancersLayout({ children }: LayoutProps<"/freelancers">) {
  return children;
}
