import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Freelance projects",
  description: "Open freelance projects from clients worldwide. Send a proposal with your price and delivery time.",
  alternates: { canonical: "/projects" },
};

export default function ProjectsLayout({ children }: LayoutProps<"/projects">) {
  return children;
}
