import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hire freelancers from India",
  description: "Browse profiles of skilled Indian freelancers by skill and experience: developers, designers, writers, marketers and more.",
  alternates: { canonical: "/freelancers" },
};

export default function FreelancersLayout({ children }: LayoutProps<"/freelancers">) {
  return children;
}
