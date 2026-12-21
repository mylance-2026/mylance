import { MessageSquare, ShieldCheck, Users, Wallet } from "lucide-react";

/** Shared copy for the Trust and safety and FAQ pages. */
export const TRUST = [
  { icon: Wallet, title: "Payment held until approval", body: "The client pays when ordering. The freelancer is paid only after the client approves the delivery." },
  { icon: ShieldCheck, title: "Transparent fees", body: "Fees are shown before you commit and frozen on each order, so they never change after the fact." },
  { icon: Users, title: "Verified reviews only", body: "Only participants in a completed order can leave a review." },
  { icon: MessageSquare, title: "Private by default", body: "Order files and messages are visible only to the people involved." },
];

export const FAQ = [
  { q: "How does Mylance work?", a: "Clients either buy a fixed-price service or publish a project and choose from freelancer proposals. Work is delivered, reviewed and approved inside an order." },
  { q: "What does it cost?", a: "Joining is free. A service fee applies to each order. See the pricing page for how it is calculated." },
  { q: "Can I be both a client and a freelancer?", a: "Yes. One account can hire and sell." },
  { q: "How are disputes handled?", a: "Either party can open a dispute on an order, and the Mylance team reviews it." },
  { q: "How do I hire a freelancer from India?", a: "Search the services or browse a category, then order a fixed-price package. Or post your project for free and compare the proposals you receive. You only approve the payment once the work is delivered." },
  { q: "Which currency do I pay in?", a: "Prices are in euros, and any major card works from any country: your bank converts the amount. Mylance adds no currency fee for clients. Freelancers are paid in their local currency, and the conversion cost comes out of their payout." },
];
