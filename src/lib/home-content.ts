import { MessageSquare, ShieldCheck, Users, Wallet } from "lucide-react";

/** Shared copy for the Trust and safety and FAQ pages. */
export const TRUST = [
  { icon: Wallet, title: "Payment held until approval", body: "The client pays when ordering. The freelancer is paid only after the client approves the delivery." },
  { icon: ShieldCheck, title: "Transparent fees", body: "Fees are shown before you commit and frozen on each order, so they never change after the fact." },
  { icon: Users, title: "Verified reviews only", body: "Only participants in a completed order can leave a review." },
  { icon: MessageSquare, title: "Private by default", body: "Order files and messages are visible only to the people involved. Our team looks only when there is a report, a dispute or a sign of a scam." },
];

export const SCAMS = [
  { title: "For everyone", items: [
    "Pay and get paid only on Mylance. Money sent another way is not protected, and we cannot get it back.",
    "Mylance never asks for your password, a login code or your card number in a message.",
    "The only real address is mylance.in. Our emails come from addresses that end in mylance.in.",
    "Before an order is paid, email addresses, phone numbers and chat links are not sent in messages. Payment details never are.",
  ] },
  { title: "If you are a client", items: [
    "Check the delivery before you approve it. After you approve, the order is closed.",
    "If something is wrong, ask for a revision or open a dispute before the automatic approval date shown on your order.",
    "The order keeps a copy of what was promised, even if the service is changed later.",
    "Look at the reviews and the date the person joined.",
  ] },
  { title: "If you are a freelancer", items: [
    "Start only when your order says it is paid. A screenshot of a payment proves nothing.",
    "You never have to pay a fee, a deposit or a training to get work.",
    "A client who \"paid too much\" and wants some of it back is a scam. Refunds are only made by Mylance.",
    "Deliver on the order page, so there is proof of what you sent and when.",
  ] },
];

export const FAQ = [
  { q: "How does Mylance work?", a: "Clients either buy a fixed-price service or publish a project and choose from freelancer proposals. Work is delivered, reviewed and approved inside an order." },
  { q: "What does it cost?", a: "Joining is free. A service fee applies to each order. See the pricing page for how it is calculated." },
  { q: "Can I be both a client and a freelancer?", a: "Yes. One account can hire and sell." },
  { q: "How do we share files?", a: "On the order page. Once an order is paid, both sides can add and download files in its private Files section (up to 25 MB per file). Files are deleted 7 days after the order ends, so download what you want to keep." },
  { q: "How are disputes handled?", a: "First you can ask to cancel: if the other side accepts, the client is refunded in full. If you cannot agree, either party can open a dispute. The Mylance team reviews it and either completes the order or refunds the client." },
  { q: "When can freelancers withdraw their earnings?", a: "14 days after the client approves the work. A delivery the client does not answer is approved automatically after 7 days. Money goes to your bank account, Wise or Payoneer." },
  { q: "How do I hire a freelancer from India?", a: "Search the services or browse a category, then order a fixed-price package. Or post your project for free and compare the proposals you receive. You only approve the payment once the work is delivered." },
  { q: "Can I pay in my own currency?", a: "Yes. Clients pay in their preferred currency at checkout, and freelancers receive their earnings in their local currency." },
];
