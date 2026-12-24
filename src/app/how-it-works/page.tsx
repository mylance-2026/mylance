import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { ArrowRight, CircleCheck, ClipboardList, Handshake, Inbox, Layers, PackageCheck, PenLine, Search, Send, Star, UserRound, Workflow, type LucideIcon } from "lucide-react";

export const metadata: Metadata = { title: "How Mylance works", description: "How to hire a freelancer on Mylance: find a service or post a project, agree on price, work together and approve the delivery before the freelancer is paid.", alternates: { canonical: "/how-it-works" } };

const FLOWS = [
  {
    title: "Buy a fixed-price service", body: "You know what you need and want a clear price.", href: "/signup?role=client", action: "Hire talent",
    steps: [[Search, "Find it", "Browse or search published services."], [Layers, "Compare", "Look at the Basic, Standard and Premium packages."], [ClipboardList, "Order", "Share your requirements and check out."], [CircleCheck, "Approve", "Receive the delivery, request revisions if needed, then approve."]],
  },
  {
    title: "Hire for a custom project", body: "Your idea is special, so let freelancers come to you.", href: "/signup?role=client", action: "Start a project",
    steps: [[PenLine, "Describe", "Publish a brief with budget, deadline and skills."], [Inbox, "Receive", "Get proposals and compare them."], [Handshake, "Choose", "Accept one proposal to start an order."], [CircleCheck, "Approve", "Track delivery and approve the finished work."]],
  },
  {
    title: "Sell as a freelancer", body: "Turn what you are good at into orders.", href: "/signup?role=freelancer", action: "Become a freelancer",
    steps: [[UserRound, "Show yourself", "Create your profile and showcase your portfolio."], [Send, "Offer", "Publish services or bid on projects."], [PackageCheck, "Deliver", "Hand over your work on the order page."], [Star, "Grow", "Get reviewed after a completed order."]],
  },
] satisfies { title: string; body: string; href: string; action: string; steps: [LucideIcon, string, string][] }[];

export default function HowItWorks() {
  return (
    <>
      <PageHeader eyebrow="Guide" icon={Workflow} title="How Mylance works" subtitle="Two ways to hire, one way to sell, one clear order process." />
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 sm:px-6 md:space-y-6 lg:px-12">
        {FLOWS.map((f, n) => (
          <section key={f.title} className="card p-6 sm:p-8 lg:p-10" aria-labelledby={`flow-${n}`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id={`flow-${n}`} className="text-2xl font-bold tracking-tight md:text-3xl">{f.title}</h2>
                <p className="mt-1.5 text-muted">{f.body}</p>
              </div>
              <Link href={f.href} className={n === 2 ? "btn-secondary" : "btn-primary"}>{f.action} <ArrowRight size={15} aria-hidden /></Link>
            </div>
            <ol className="steps mt-8">
              {f.steps.map(([Icon, title, body], i) => (
                <li key={title}>
                  <span className="step-dot"><Icon size={20} aria-hidden /></span>
                  <div>
                    <h3 className="font-semibold"><span className="text-accent">{i + 1}.</span> {title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
