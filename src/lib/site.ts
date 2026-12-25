import {
  Code2, Palette, PenLine, Megaphone, Video, Music, Briefcase, LineChart, Languages, Smartphone,
  type LucideIcon,
} from "lucide-react";

export interface Category {
  slug: string;
  name: string;
  blurb: string;
  icon: LucideIcon;
}

// Taxonomy only (no marketplace data).
export const CATEGORIES: Category[] = [
  { slug: "development", name: "Development & IT", blurb: "Web, backend, DevOps and software engineering.", icon: Code2 },
  { slug: "design", name: "Design & Creative", blurb: "Brand identity, UI/UX, illustration and graphics.", icon: Palette },
  { slug: "writing", name: "Writing & Content", blurb: "Copywriting, editing, technical and long-form content.", icon: PenLine },
  { slug: "marketing", name: "Digital Marketing", blurb: "SEO, paid media, social and growth strategy.", icon: Megaphone },
  { slug: "video", name: "Video & Animation", blurb: "Editing, motion graphics and explainer videos.", icon: Video },
  { slug: "audio", name: "Music & Audio", blurb: "Voice-over, mixing, mastering and sound design.", icon: Music },
  { slug: "business", name: "Business & Admin", blurb: "Virtual assistance, consulting and operations.", icon: Briefcase },
  { slug: "data", name: "Data & Analytics", blurb: "Analysis, dashboards, machine learning and research.", icon: LineChart },
  { slug: "translation", name: "Translation", blurb: "Localization and translation across languages.", icon: Languages },
  { slug: "mobile", name: "Mobile Apps", blurb: "iOS, Android and cross-platform development.", icon: Smartphone },
];

/** Before signing in: what Mylance is. After: the marketplace. */
export const VISITOR_NAV = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
  { href: "/explore", label: "Browse services" },
];

export const NAV = [
  { href: "/home", label: "Home" },
  { href: "/explore", label: "Explore" },
  { href: "/projects", label: "Projects" },
  { href: "/freelancers", label: "Freelancers" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
];

/** Links that only make sense once their list has something in it. */
const NEEDS: Record<string, "services" | "projects" | "freelancers"> = { "/explore": "services", "/categories": "services", "/projects": "projects", "/freelancers": "freelancers" };
export const withContent = <T extends { href: string }>(links: T[], has: Record<"services" | "projects" | "freelancers", boolean>) =>
  links.filter((l) => !NEEDS[l.href] || has[NEEDS[l.href]]);

/** Who runs Mylance, shown on the legal and contact pages. */
export const OWNER = {
  name: "Rizwane Anevarhoussene",
  /** Legal form required after the name of a French sole trader. */
  legalName: "Rizwane Anevarhoussene EI",
  country: "France",
  registration: "RCS Cherbourg 132 760 398",
  /** Client service mailbox, shown wherever people are told to write to us. */
  email: "support@mylance.in",
};

export const FOOTER = {
  Marketplace: [
    { href: "/explore", label: "Explore services" },
    { href: "/categories", label: "Categories" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/pricing", label: "Pricing" },
    { href: "/why-mylance", label: "Why Mylance" },
  ],
  Company: [
    { href: "/about", label: "About" },
    { href: "/trust-and-safety", label: "Trust and safety" },
    { href: "/faq", label: "FAQ" },
    { href: "/contact", label: "Contact" },
  ],
  Legal: [
    { href: "/terms", label: "Terms of Service" },
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/community-guidelines", label: "Community Guidelines" },
    { href: "/legal-notice", label: "Legal notice" },
  ],
};
