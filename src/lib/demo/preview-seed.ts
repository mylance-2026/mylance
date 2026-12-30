import type { OrderStatus, Package } from "../types";
import type { Db, OrderRec, ServiceRec, User } from "./store";

/** Example people and work for the preview site only. This branch must never go live. */
export const CLIENT = "emma", FREELANCER = "leo";
const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const inDays = (d: number) => ago(-d).slice(0, 10);

const person = (id: string, name: string, freelancer: boolean, headline: string, bio: string, skills: string[]): User => ({
  id, email: `${id}@example.com`, pw: "", name, username: id, isClient: !freelancer, isFreelancer: freelancer, isAdmin: false, suspended: false,
  country: "FR", headline, bio, skills, languages: ["English", "French"], level: "expert", timezone: "Europe/Paris", available: true, createdAt: ago(300), portfolio: [],
});
const packs = (eur: number, days: number, what: string): Package[] => ([["basic", 1, "Basic"], ["standard", 2, "Standard"], ["premium", 3.5, "Premium"]] as const).map(([tier, x, name]) => ({
  tier, title: name, name, description: `${name}: ${what}`, priceMinor: Math.round(eur * x) * 100, currency: "EUR", deliveryDays: Math.round(days * x), revisions: Math.ceil(x) + 1, features: ["Source files", "Clear hand-over", ...(x > 1 ? ["Priority replies"] : [])],
}) as unknown as Package);
const service = (id: string, sellerId: string, title: string, categorySlug: string, tags: string[], eur: number, days: number): ServiceRec => ({
  id, slug: id, sellerId, title, categorySlug, tags, description: `${title}, made for small businesses.\n\nYou tell me what you need, I send a first version, and we improve it together until you are happy.`,
  requirements: "A few words about your business and any examples you like.", packages: packs(eur, days, title.toLowerCase()), status: "published", moderation: "approved", createdAt: ago(days + 3),
});

export function previewSeed(): Omit<Db, "ready"> {
  const users = [
    person(CLIENT, "Emma Example", false, "", "I run a small ceramics shop.", []),
    person(FREELANCER, "Leo Example", true, "Web designer for small businesses", "I build clear, fast websites and look after them.", ["Web design", "React", "Branding"]),
    person("nina", "Nina Example", true, "Video editor", "Short videos for social media.", ["Video editing", "Motion"]),
    person("sam", "Sam Example", true, "Translator and copywriter", "Words that sound natural.", ["Translation", "Copywriting"]),
    person("noah", "Noah Example", false, "", "I organise events.", []),
  ];
  const services = [
    service("s-website", FREELANCER, "Website for your small business", "development", ["Web design", "React"], 240, 5),
    service("s-logo", FREELANCER, "Logo and brand kit", "design", ["Branding", "Logo"], 120, 4),
    service("s-video", "nina", "Short product video", "video", ["Video editing", "Motion"], 90, 3),
    service("s-translate", "sam", "Website translation", "translation", ["Translation", "Copywriting"], 60, 2),
  ];
  const orders: OrderRec[] = [], payments: Db["payments"] = [];
  const order = (id: string, title: string, clientId: string, freelancerId: string, eur: number, status: OrderStatus, days: number, due: string, serviceId?: string) => {
    const base = eur * 100, fee = Math.round(base * 0.05), closed = status === "completed", delivered = closed || status === "delivered";
    orders.push({
      id, clientId, freelancerId, title, serviceId, tier: serviceId ? "basic" : undefined, status, currency: "EUR", baseMinor: base, clientFeeBps: 500, freelancerFeeBps: 500, clientFeeMinor: fee, freelancerFeeMinor: fee,
      requirements: "Warm colours, simple words, and it has to work well on a phone.", deadline: due, revisionsAllowed: 2, revisionsUsed: 0,
      deliveries: delivered ? [{ id: `${id}-d`, notes: "Here is the finished work. Tell me what you think!", at: ago(days + 0.2) }] : [],
      events: [{ at: ago(days + 6), text: "Order placed" }, { at: ago(days + 5), text: "Work started" }, ...(delivered ? [{ at: ago(days + 0.2), text: "Work delivered" }] : []), ...(closed ? [{ at: ago(days), text: "Order completed" }] : [])],
      createdAt: ago(days + 6), closedAt: closed ? ago(days) : null,
    });
    payments.push({ id: `p-${id}`, orderId: id, ref: "", status: "succeeded", amountMinor: base + fee, currency: "EUR", at: ago(days + 5.5) });
  };
  order("o-shop", "Website for your small business", CLIENT, FREELANCER, 240, "in_progress", 1, inDays(5), "s-website");
  order("o-logo", "Logo and brand kit", CLIENT, FREELANCER, 120, "delivered", 2, inDays(2), "s-logo");
  order("o-video", "Short product video", CLIENT, "nina", 90, "completed", 12, inDays(-10), "s-video");
  order("o-event", "Event landing page", "noah", FREELANCER, 420, "completed", 6, inDays(-5));
  order("o-poster", "Poster design", "noah", FREELANCER, 160, "completed", 21, inDays(-20));
  order("o-booking", "Booking page", CLIENT, FREELANCER, 380, "completed", 48, inDays(-46));
  order("o-menu", "Menu design", "noah", FREELANCER, 140, "completed", 95, inDays(-94));
  orders[0].updates = [
    { id: "u1", percent: 10, done: "I looked through your photos and chose the colours: warm sand with the blue of your logo.", next: "First sketch of the front page.", at: ago(0.95) },
    { id: "u2", percent: 25, done: "The sketch of the front page is ready, with room for your four photos.", next: "Building the page for phone and computer.", at: ago(0.6) },
    { id: "u3", percent: 50, done: "The front page works on phone and computer, with your own photos.", next: "The contact page and the opening hours.", at: ago(0.15) },
  ];
  return {
    sessionUserId: null, users, services, orders, payments,
    projects: [
      { id: "p-ceramics", ownerId: CLIENT, title: "Online shop for ceramics", description: "I need a small online shop with about ten products.\n\nIt should be easy for me to add new ones myself.", categorySlug: "development", skills: ["Web design", "Shopify"], budgetType: "fixed", minMinor: 40000, maxMinor: 90000, currency: "EUR", deadline: inDays(35), status: "published", createdAt: ago(2) },
      { id: "p-aftermovie", ownerId: "noah", title: "After-movie for a music evening", description: "Two hours of footage to turn into a one-minute video.", categorySlug: "video", skills: ["Video editing"], budgetType: "fixed", minMinor: 15000, maxMinor: 30000, currency: "EUR", deadline: inDays(20), status: "published", createdAt: ago(1) },
      { id: "p-soap", ownerId: "noah", title: "Packaging for a soap brand", description: "We sell four soaps and need a simple, warm box design for each of them.", categorySlug: "design", skills: ["Branding", "Packaging"], budgetType: "fixed", minMinor: 20000, maxMinor: 45000, currency: "EUR", deadline: inDays(25), status: "published", createdAt: ago(0.1) },
    ],
    proposals: [
      { id: "pr-leo", projectId: "p-ceramics", freelancerId: FREELANCER, cover: "Hi Emma, I have built shops like this before. I can show you a first version within a week.", priceMinor: 65000, currency: "EUR", days: 14, status: "submitted", createdAt: ago(1) },
      { id: "pr-sam", projectId: "p-ceramics", freelancerId: "sam", cover: "I can write all the product texts in English and French.", priceMinor: 42000, currency: "EUR", days: 10, status: "submitted", createdAt: ago(0.6) },
    ],
    convs: [
      { id: "c-leo", a: CLIENT, b: FREELANCER, context: "Website for your small business", reads: {}, messages: [
        { id: "m1", from: CLIENT, text: "Hi Leo! I sent you the photos of the shop.", at: ago(1) },
        { id: "m2", from: FREELANCER, text: "Got them, they look great. I'll start with the front page today.", at: ago(0.9) },
        { id: "m3", from: CLIENT, text: "Perfect. Can the button be the same blue as the logo?", at: ago(0.3) },
        { id: "m4", from: FREELANCER, text: "Of course. You'll see it in the first version tomorrow.", at: ago(0.2) },
      ] },
      { id: "c-noah", a: "noah", b: FREELANCER, context: "Event landing page", reads: {}, messages: [{ id: "m5", from: "noah", text: "Thanks again, the page worked really well!", at: ago(5) }] },
    ],
    notifs: [
      { id: "n0", userId: CLIENT, text: "How was \"Booking page\"? Rate your freelancer to help the next client.", href: "/dashboard/orders/o-booking", read: false, at: ago(1) },
      { id: "n5", userId: CLIENT, text: "Progress on \"Website for your small business\": 50% done", href: "/dashboard/orders/o-shop", read: false, at: ago(0.15) },
      { id: "n1", userId: CLIENT, text: "Leo delivered: Logo and brand kit", href: "/dashboard/orders/o-logo", read: false, at: ago(2) },
      { id: "n2", userId: CLIENT, text: "New proposal for: Online shop for ceramics", href: "/dashboard/projects/p-ceramics", read: false, at: ago(0.6) },
      { id: "n4", userId: FREELANCER, text: "New project in Design & Creative: \"Packaging for a soap brand\"", href: "/projects/p-soap", read: false, at: ago(0.1) },
      { id: "n3", userId: FREELANCER, text: "Emma sent you a message", href: "/dashboard/messages", read: false, at: ago(0.3) },
    ],
    reviews: [
      { id: "r1", orderId: "o-video", serviceId: "s-video", fromId: CLIENT, toId: "nina", rating: 5, text: "Example review: quick, friendly and exactly what I asked for.", at: ago(11), forFreelancer: true  },
      { id: "r2", orderId: "o-event", fromId: "noah", toId: FREELANCER, rating: 5, text: "Example review: clear page, delivered on time.", at: ago(5), forFreelancer: true  },
      { id: "r3", orderId: "o-poster", fromId: "noah", toId: FREELANCER, rating: 4, text: "Example review: good poster, one small change needed.", at: ago(20), forFreelancer: true  },
      { id: "r4", orderId: "o-menu", fromId: "noah", toId: FREELANCER, rating: 5, text: "Example review: our menu finally looks good on a phone.", at: ago(94), forFreelancer: true, serviceId: "s-logo" },
      { id: "r5", orderId: "o-event", fromId: FREELANCER, toId: "noah", rating: 5, text: "Example review: clear brief and quick answers.", at: ago(4), forFreelancer: false },
    ],
    favs: [{ userId: CLIENT, serviceId: "s-translate" }], resets: [],
    payouts: [{ id: "po1", userId: FREELANCER, amountMinor: 30000, currency: "EUR", status: "paid", at: ago(30), feeMinor: 270, payoutCurrency: "EUR", payoutAmountMinor: 29730, fxRate: 1, provider: "Wise", paidAt: ago(29) }],
    disputes: [], reports: [], audit: [], contacts: [], settings: { clientFeeBps: 800, clientDiscountBps: 300, freelancerFeeBps: 500, requireModeration: false },
  };
}
