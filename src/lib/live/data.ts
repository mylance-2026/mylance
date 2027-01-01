"use client";

import { useSyncExternalStore } from "react";
import type {
  AuditRec, ContactRec, ConvRec, Db, DisputeRec, FavRec, FlagRec, NotifRec, OrderRec, PaymentRec, PayoutRec,
  PortfolioItem, ProjectRec, ProposalRec, ReportRec, ReviewRec, ServiceRec, User,
} from "../demo/store";
import type { OrderStatus, Package, Tier } from "../types";
import { supabase } from "../supabase/browser";

/**
 * Everything the signed-in person may see, loaded from Supabase (row level security decides
 * what comes back) and shaped like the preview layer's Db, so the pages work unchanged.
 * It reloads after each action, when the tab regains focus, and every 30 seconds.
 */
export interface LiveData { db: Db; loading: boolean; error: string | null }

const EMPTY_DB: Db = {
  ready: false, sessionUserId: null, users: [], services: [], projects: [], proposals: [], orders: [], payments: [],
  convs: [], notifs: [], reviews: [], favs: [], resets: [], payoutAccounts: [], payouts: [], disputes: [], reports: [], flags: [], blocks: [], audit: [], contacts: [],
  settings: { clientFeeBps: 800, clientDiscountBps: 300, freelancerFeeBps: 500, requireModeration: false, autoCompleteDays: 7, payoutHoldDays: 14, startLimitDays: 5 },
};
const SERVER: LiveData = { db: EMPTY_DB, loading: true, error: null };

let state: LiveData = SERVER;
let started = false;
let inflight: Promise<void> | null = null;
let queued = false;
const subs = new Set<() => void>();
const set = (s: LiveData) => { state = s; subs.forEach((f) => f()); };

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const pkg = (p: Row): Package => ({
  tier: p.tier as Tier, priceMinor: Number(p.price_minor), currency: p.currency, deliveryDays: p.delivery_days,
  revisions: p.revisions, description: p.description ?? "", features: p.features ?? [],
});
const TIER_ORDER = { basic: 0, standard: 1, premium: 2 } as Record<string, number>;

async function fetchAll(): Promise<Db> {
  const sb = supabase();
  const { data: auth } = await sb.auth.getUser();
  const me = auth.user?.id ?? null;
  const { data: adminFlag } = me ? await sb.rpc("is_admin") : { data: false };
  const admin = adminFlag === true;

  const q = <T = Row>(p: PromiseLike<{ data: T[] | null; error: unknown }>) => p.then((r) => (r.data ?? []) as T[]);
  const none = Promise.resolve([] as Row[]);

  const [
    profiles, portfolio, services, projects, reviews, settings,
    proposals, orders, payments, convs, reads, notifs, favs, payouts, disputes, reports, audit, contacts, adminUsers, payoutAccounts, flags, blocks,
  ] = await Promise.all([
    q(sb.from("profiles").select("*")),
    q(sb.from("portfolio_items").select("*").order("created_at")),
    q(sb.from("services").select("*, service_packages(*)").order("created_at", { ascending: false })),
    q(sb.from("projects").select("*").order("created_at", { ascending: false })),
    q(sb.from("reviews").select("*").order("created_at", { ascending: false })),
    q(sb.from("platform_settings").select("key, value")),
    me ? q(sb.from("proposals").select("*").order("created_at", { ascending: false })) : none,
    me ? q(sb.from("orders").select("*, order_events(*), order_deliveries(*), order_files(*), cancellations(*)").order("created_at", { ascending: false })) : none,
    me ? q(sb.from("payments").select("*")) : none,
    me ? q(sb.from("conversations").select("*, messages(*)").order("created_at", { ascending: false })) : none,
    me ? q(sb.from("conversation_reads").select("*")) : none,
    me ? q(sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(200)) : none,
    me ? q(sb.from("favourites").select("*")) : none,
    me ? q(sb.from("payouts").select("*").order("created_at", { ascending: false })) : none,
    me ? q(sb.from("disputes").select("*").order("created_at", { ascending: false })) : none,
    me ? q(sb.from("reports").select("*").order("created_at", { ascending: false })) : none,
    admin ? q(sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(500)) : none,
    admin ? q(sb.from("contact_messages").select("*").order("created_at", { ascending: false })) : none,
    admin ? q(sb.rpc("admin_list_users") as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>) : none,
    me ? q(sb.from("payout_accounts").select("*")) : none,
    admin ? q(sb.from("safety_flags").select("*").order("created_at", { ascending: false }).limit(300)) : none,
    me ? q(sb.from("user_blocks").select("blocked_id")) : none,
  ]);

  const emails = new Map(adminUsers.map((u) => [u.id as string, u]));
  const portfolioBy = new Map<string, PortfolioItem[]>();
  for (const p of portfolio) {
    const list = portfolioBy.get(p.profile_id) ?? [];
    list.push({ id: p.id, title: p.title, url: p.url, description: p.description, imageUrl: p.image_url ?? "" });
    portfolioBy.set(p.profile_id, list);
  }
  const users: User[] = profiles.map((p) => ({
    id: p.id, email: emails.get(p.id)?.email ?? (p.id === me ? auth.user?.email ?? "" : ""), pw: "",
    name: p.display_name, username: p.username, isClient: p.is_client, isFreelancer: p.is_freelancer,
    isAdmin: emails.get(p.id)?.is_admin ?? (p.id === me ? admin : false), suspended: p.suspended,
    country: p.country, headline: p.headline, bio: p.bio, skills: p.skills ?? [], languages: p.languages ?? [],
    level: p.level, timezone: p.timezone, available: p.available, createdAt: p.created_at, portfolio: portfolioBy.get(p.id) ?? [], avatarUrl: p.avatar_url ?? "", emailNotifications: p.email_notifications ?? true, workCategories: p.work_categories ?? null,
  }));

  const proposalProject = new Map(proposals.map((p) => [p.id as string, p.project_id as string]));
  const fees = settings.find((s) => s.key === "fees")?.value ?? {};
  const moderation = settings.find((s) => s.key === "moderation")?.value ?? {};

  return {
    ready: true,
    sessionUserId: me,
    users,
    services: services.map((s): ServiceRec => ({
      id: s.id, slug: s.slug, sellerId: s.seller_id, title: s.title, description: s.description, categorySlug: s.category_slug,
      tags: s.tags ?? [], requirements: s.requirements ?? "", status: s.status, moderation: s.moderation, createdAt: s.created_at, coverUrl: s.cover_url ?? "",
      packages: ((s.service_packages ?? []) as Row[]).sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier]).map(pkg),
    })),
    projects: projects.map((p): ProjectRec => ({
      id: p.id, ownerId: p.owner_id, title: p.title, description: p.description, categorySlug: p.category_slug ?? "",
      skills: p.skills ?? [], budgetType: p.budget_type, minMinor: Number(p.budget_min_minor), maxMinor: Number(p.budget_max_minor),
      currency: p.currency, deadline: p.deadline ?? "", status: p.status, createdAt: p.created_at,
    })),
    proposals: proposals.map((p): ProposalRec => ({
      id: p.id, projectId: p.project_id, freelancerId: p.freelancer_id, cover: p.cover_letter, priceMinor: Number(p.price_minor),
      currency: p.currency, days: p.delivery_days, status: p.status, createdAt: p.created_at,
    })),
    orders: orders.map((o): OrderRec => ({
      id: o.id, clientId: o.client_id, freelancerId: o.freelancer_id, title: o.title,
      serviceId: o.service_id ?? undefined, tier: o.tier ?? undefined, proposalId: o.proposal_id ?? undefined,
      projectId: o.proposal_id ? proposalProject.get(o.proposal_id) : undefined,
      status: o.status as OrderStatus, currency: o.currency, baseMinor: Number(o.base_minor),
      clientFeeBps: o.client_fee_bps, freelancerFeeBps: o.freelancer_fee_bps,
      clientFeeMinor: Number(o.client_fee_minor) - (o.discount_applied ? Number(o.client_discount_minor ?? 0) : 0),
      clientDiscountBps: o.client_discount_bps ?? 0, clientDiscountMinor: Number(o.client_discount_minor ?? 0), discountApplied: o.discount_applied === true,
      freelancerFeeMinor: Number(o.freelancer_fee_minor),
      requirements: o.requirements, deadline: o.deadline ?? "", revisionsAllowed: o.revisions_allowed, revisionsUsed: o.revisions_used,
      deliveries: ((o.order_deliveries ?? []) as Row[]).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((d) => ({ id: d.id, notes: d.notes, at: d.created_at })),
      events: ((o.order_events ?? []) as Row[]).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((e) => ({ at: e.created_at, text: capital(e.text) })),
      createdAt: o.created_at,
      closedAt: o.closed_at ?? null, paidAt: o.paid_at ?? null, contested: o.payment_contested === true,
      cancellations: ((o.cancellations ?? []) as Row[]).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((c) => ({ id: c.id, by: c.requested_by, reason: c.reason, status: c.status, at: c.created_at, answeredAt: c.answered_at })),
      terms: o.terms ?? undefined,
      files: ((o.order_files ?? []) as Row[]).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((f) => ({ id: f.id, name: f.name, sizeBytes: Number(f.size_bytes), path: f.path, uploaderId: f.uploader_id, at: f.created_at })),
    })),
    payments: payments.map((p): PaymentRec => ({
      id: p.id, orderId: p.order_id, ref: p.provider_ref ?? "", status: p.status === "refunded" || p.status === "refund_pending" ? "refunded" : "succeeded",
      amountMinor: Number(p.amount_minor), currency: p.currency, at: p.created_at,
    })).filter((p, i) => ["succeeded", "refund_pending", "refunded", "partially_refunded"].includes(payments[i].status)),
    convs: convs.map((c): ConvRec => ({
      id: c.id, a: c.user_a, b: c.user_b, context: c.context,
      messages: ((c.messages ?? []) as Row[]).sort((x, y) => x.created_at.localeCompare(y.created_at)).map((m) => ({ id: m.id, from: m.sender_id, text: m.body, at: m.created_at })),
      reads: Object.fromEntries(reads.filter((r) => r.conversation_id === c.id).map((r) => [r.user_id, r.read_at])),
    })),
    notifs: notifs.map((n): NotifRec => ({ id: n.id, userId: n.user_id, text: n.text, href: n.href, read: n.read, at: n.created_at })),
    reviews: reviews.map((r): ReviewRec => ({ id: r.id, orderId: r.order_id, fromId: r.from_id, toId: r.to_id, rating: r.rating, text: r.text, at: r.created_at, forFreelancer: r.for_freelancer === true, serviceId: r.service_id ?? undefined })),
    favs: favs.map((f): FavRec => ({ userId: f.user_id, serviceId: f.service_id })),
    resets: [],
    payoutAccounts: payoutAccounts.map((a) => ({ userId: a.user_id, method: a.method, holder: a.holder, account: a.account, bankCode: a.bank_code, country: a.country })),
    payouts: payouts.map((p): PayoutRec => ({
      id: p.id, userId: p.user_id, amountMinor: Number(p.amount_minor), currency: p.currency, status: p.status, at: p.created_at,
      feeMinor: Number(p.fee_minor ?? 0), payoutCurrency: p.payout_currency ?? undefined,
      payoutAmountMinor: p.payout_amount_minor == null ? undefined : Number(p.payout_amount_minor),
      fxRate: p.fx_rate == null ? undefined : Number(p.fx_rate), provider: p.provider ?? "", providerRef: p.provider_ref ?? "", paidAt: p.paid_at ?? undefined,
      destination: p.destination ? { method: p.destination.method, holder: p.destination.holder, account: p.destination.account, bankCode: p.destination.bank_code, country: p.destination.country } : undefined,
    })),
    disputes: disputes.map((d): DisputeRec => ({ id: d.id, orderId: d.order_id, openedBy: d.opened_by, reason: d.reason, status: d.status, resolution: d.resolution, at: d.created_at })),
    reports: reports.map((r): ReportRec => ({ id: r.id, reporterId: r.reporter_id, serviceId: r.service_id ?? undefined, userId: r.user_id ?? undefined, projectId: r.project_id ?? undefined, reason: r.reason, status: r.status, at: r.created_at, evidence: r.evidence ?? undefined })),
    flags: flags.map((f): FlagRec => ({ id: f.id, userId: f.user_id, otherId: f.other_id ?? undefined, kind: f.kind, source: f.source, blocked: f.blocked, excerpt: f.excerpt, href: f.href, status: f.status, at: f.created_at })),
    blocks: blocks.map((b) => b.blocked_id as string),
    audit: audit.map((a): AuditRec => ({ id: String(a.id), at: a.created_at, actor: a.actor_id ?? "system", action: a.action, entity: [a.entity, a.entity_id].filter(Boolean).join(":") })),
    contacts: contacts.map((c): ContactRec => ({ id: c.id, name: c.name, email: c.email, message: c.message, at: c.created_at })),
    settings: {
      clientFeeBps: Number(fees.client_fee_bps ?? 500),
      clientDiscountBps: Number(fees.client_discount_bps ?? 0),
      clientMinFeeMinor: Number(fees.client_min_fee_minor ?? 0),
      clientSmallBelowMinor: Number(fees.client_small_below_minor ?? 0),
      clientSmallExtraMinor: Number(fees.client_small_extra_minor ?? 0),
      clientDiscountFromMinor: Number(fees.client_discount_from_minor ?? 0),
      freelancerFeeBps: Number(fees.freelancer_fee_bps ?? 500),
      requireModeration: Boolean(moderation.require ?? false),
      autoCompleteDays: Number(settings.find((s) => s.key === "auto_complete")?.value?.days ?? 7),
      payoutHoldDays: Number(settings.find((s) => s.key === "payout_hold")?.value?.days ?? 14),
      startLimitDays: Number(settings.find((s) => s.key === "start_limit")?.value?.days ?? 5),
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Reloads everything; calls made while a load runs are merged into one more load. */
export function reloadLive(): Promise<void> {
  if (inflight) { queued = true; return inflight; }
  inflight = fetchAll()
    .then((db) => set({ db, loading: false, error: null }))
    .catch((e) => set({ ...state, loading: false, error: e instanceof Error ? e.message : "Could not load data." }))
    .finally(() => {
      inflight = null;
      if (queued) { queued = false; void reloadLive(); }
    });
  return inflight;
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  void reloadLive();
  supabase().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(() => void reloadLive(), 0);
  });
  window.addEventListener("focus", () => void reloadLive());
  // New messages and notifications arrive at once (row level security decides what each person receives).
  let soon: ReturnType<typeof setTimeout> | null = null;
  const nudge = () => { if (soon) clearTimeout(soon); soon = setTimeout(() => void reloadLive(), 250); };
  supabase()
    .channel("mylance-live")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, nudge)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, nudge)
    .subscribe();
  setInterval(() => { if (document.visibilityState === "visible") void reloadLive(); }, 30_000);
}

export function useLiveData(): LiveData {
  start();
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => state, () => SERVER);
}
