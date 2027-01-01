"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { OrderStatus, Package } from "../types";
import { LIVE } from "../backend";
import { useLiveSession } from "../live/session";
import { useLiveData } from "../live/data";

/**
 * Local preview data layer. Everything lives in this browser's localStorage so the whole
 * frontend can be exercised end to end before the real backend exists. It is enabled only
 * with NEXT_PUBLIC_DEMO_MODE=1 and must be replaced by the server-backed adapter.
 * Nothing here moves real money.
 */
export const DEMO = !LIVE && process.env.NEXT_PUBLIC_DEMO_MODE === "1";
const KEY = "mylance.local.v1";

export interface User {
  id: string; email: string; pw: string; name: string; username: string;
  isClient: boolean; isFreelancer: boolean; isAdmin: boolean; suspended: boolean;
  country: string; headline: string; bio: string; skills: string[]; languages: string[];
  level: string; timezone: string; available: boolean; createdAt: string;
  portfolio?: PortfolioItem[];
  avatarUrl?: string;
  emailNotifications?: boolean;
  /** Kinds of work the freelancer wants project alerts for; null until they choose. */
  workCategories?: string[] | null;
}
export interface PortfolioItem { id: string; title: string; url: string; description: string; imageUrl?: string }
export interface FavRec { userId: string; serviceId: string }
export interface ResetRec { token: string; userId: string; at: string }
export interface ServiceRec {
  id: string; slug: string; sellerId: string; title: string; description: string; categorySlug: string;
  tags: string[]; requirements: string; packages: Package[];
  status: "draft" | "published" | "paused" | "archived" | "rejected";
  moderation: "pending" | "approved" | "rejected"; createdAt: string;
  coverUrl?: string;
}
export interface ProjectRec {
  id: string; ownerId: string; title: string; description: string; categorySlug: string; skills: string[];
  budgetType: "fixed" | "hourly"; minMinor: number; maxMinor: number; currency: string; deadline: string;
  status: "draft" | "published" | "in_progress" | "completed" | "cancelled"; createdAt: string;
}
export interface ProposalRec {
  id: string; projectId: string; freelancerId: string; cover: string; priceMinor: number; currency: string;
  days: number; status: "submitted" | "viewed" | "shortlisted" | "accepted" | "rejected" | "withdrawn"; createdAt: string;
}
export interface OrderRec {
  id: string; clientId: string; freelancerId: string; title: string;
  serviceId?: string; tier?: string; proposalId?: string; projectId?: string;
  status: OrderStatus; currency: string; baseMinor: number;
  clientFeeBps: number; freelancerFeeBps: number; clientFeeMinor: number; freelancerFeeMinor: number;
  /** Saved by paying with a European card or bank transfer. Once applied, clientFeeMinor is already the lower fee. */
  clientDiscountBps?: number; clientDiscountMinor?: number; discountApplied?: boolean;
  requirements: string; deadline: string; revisionsAllowed: number; revisionsUsed: number;
  deliveries: { id: string; notes: string; at: string }[];
  events: { at: string; text: string }[]; createdAt: string;
  files?: OrderFile[];
  /** What was sold or proposed, copied when the order was made: later edits do not change it. */
  terms?: { title?: string; description?: string; package?: string; features?: string[]; delivery_days?: number };
  /** When the order was completed, cancelled or refunded. */
  closedAt?: string | null;
  paidAt?: string | null;
  /** The client's bank is questioning or has taken back the payment: these earnings are on hold. */
  contested?: boolean;
  cancellations?: CancellationRec[];
}
export interface CancellationRec { id: string; by: string; reason: string; status: "open" | "accepted" | "refused" | "closed"; at: string; answeredAt?: string | null }
/** Where a freelancer wants to be paid. For Wise and Payoneer, `account` is the email of that account. */
export interface PayoutAccount { userId: string; method: "bank" | "wise" | "payoneer"; holder: string; account: string; bankCode: string; country: string }
export interface OrderFile { id: string; name: string; sizeBytes: number; path: string; uploaderId: string; at: string }
export interface PaymentRec { id: string; orderId: string; ref: string; status: "succeeded" | "refunded"; amountMinor: number; currency: string; at: string }
export interface ConvRec { id: string; a: string; b: string; context: string; messages: { id: string; from: string; text: string; at: string }[]; reads: Record<string, string> }
export interface NotifRec { id: string; userId: string; text: string; href: string; read: boolean; at: string }
export interface ReviewRec { id: string; orderId: string; fromId: string; toId: string; rating: number; text: string; at: string;
  /** True when it rates someone's work as a freelancer, false when it rates a client. */
  forFreelancer: boolean; serviceId?: string;
}
export interface PayoutRec {
  id: string; userId: string; amountMinor: number; currency: string; status: "pending" | "paid" | "rejected"; at: string;
  /** Filled in when the payout is sent: transfer fee (paid by the freelancer), what arrived, the rate and the service used. */
  feeMinor?: number; payoutCurrency?: string; payoutAmountMinor?: number; fxRate?: number; provider?: string; providerRef?: string; paidAt?: string;
  /** The payout details at the moment of the request. */
  destination?: Omit<PayoutAccount, "userId">;
}
export interface DisputeRec { id: string; orderId: string; openedBy: string; reason: string; status: "open" | "resolved"; resolution: string; at: string }
export interface ReportRec { id: string; reporterId: string; serviceId?: string; userId?: string; projectId?: string; reason: string; status: "open" | "resolved"; at: string;
  /** The last messages of the reported conversation, kept as proof. `mine` = written by the person who reports. */
  evidence?: { mine: boolean; text: string; at: string }[];
}
/** A warning sign for admins. `blocked`: the text was refused, so nobody received it. */
export interface FlagRec { id: string; userId: string; otherId?: string; kind: string; source: string; blocked: boolean; excerpt: string; href: string; status: "open" | "resolved"; at: string }
export interface AuditRec { id: string; at: string; actor: string; action: string; entity: string }
export interface ContactRec { id: string; name: string; email: string; message: string; at: string }

export interface Db {
  ready: boolean;
  sessionUserId: string | null;
  users: User[]; services: ServiceRec[]; projects: ProjectRec[]; proposals: ProposalRec[];
  orders: OrderRec[]; payments: PaymentRec[]; convs: ConvRec[]; notifs: NotifRec[]; reviews: ReviewRec[];
  favs: FavRec[]; resets: ResetRec[];
  payoutAccounts: PayoutAccount[]; payouts: PayoutRec[]; disputes: DisputeRec[]; reports: ReportRec[]; flags: FlagRec[]; blocks: string[]; audit: AuditRec[]; contacts: ContactRec[];
  settings: { clientFeeBps: number; clientDiscountBps?: number; clientMinFeeMinor?: number; clientSmallBelowMinor?: number; clientSmallExtraMinor?: number; clientDiscountFromMinor?: number; freelancerFeeBps: number; requireModeration: boolean; autoCompleteDays?: number; payoutHoldDays?: number; startLimitDays?: number };
}

const blank = (ready: boolean): Db => ({
  ready, sessionUserId: null, users: [], services: [], projects: [], proposals: [], orders: [], payments: [],
  convs: [], notifs: [], reviews: [], favs: [], resets: [], payoutAccounts: [], payouts: [], disputes: [], reports: [], flags: [], blocks: [], audit: [], contacts: [],
  settings: { clientFeeBps: 800, clientDiscountBps: 300, clientMinFeeMinor: 300, clientSmallBelowMinor: 2000, clientSmallExtraMinor: 100, clientDiscountFromMinor: 6000, freelancerFeeBps: 500, requireModeration: false, autoCompleteDays: 7, payoutHoldDays: 14, startLimitDays: 5 },
});
const EMPTY = blank(false);

export const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
export const now = () => new Date().toISOString();

let cache: Db = EMPTY;
let loaded = false;
const subs = new Set<() => void>();

function load(): Db {
  const base = blank(true);
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...base, ...JSON.parse(raw), ready: true };
  } catch {
    /* corrupted or blocked storage: start clean */
  }
  return base;
}
function persist(d: Db) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...d, ready: undefined })); } catch { /* storage full or blocked */ }
}
const emit = () => subs.forEach((s) => s());

function snapshot(): Db {
  if (!loaded && typeof window !== "undefined") {
    cache = load();
    loaded = true;
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) { cache = load(); emit(); }
    });
  }
  return cache;
}

export function mutate(fn: (d: Db) => void) {
  const next = structuredClone(snapshot());
  fn(next);
  cache = next;
  persist(next);
  emit();
}
export function read(): Db { return snapshot(); }

export function useDb(): Db {
  /* eslint-disable react-hooks/rules-of-hooks */
  if (LIVE) return useLiveData().db;
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, snapshot, () => EMPTY);
  /* eslint-enable react-hooks/rules-of-hooks */
}
/**
 * The signed-in person and everything they may see. With Supabase connected (LIVE) the person
 * comes from Supabase Auth and the data from src/lib/live/data.ts. LIVE is fixed at build time,
 * so the same hooks run on every render.
 */
export function useSession() {
  /* eslint-disable react-hooks/rules-of-hooks */
  if (LIVE) {
    const s = useLiveSession();
    const live = useLiveData();
    const db = useMemo<Db>(() => {
      if (!s.user) return { ...live.db, ready: s.ready && !live.loading, sessionUserId: null };
      const users = live.db.users.some((u) => u.id === s.user!.id)
        ? live.db.users.map((u) => (u.id === s.user!.id ? { ...u, email: s.user!.email, isAdmin: s.user!.isAdmin } : u))
        : [...live.db.users, s.user];
      // Right after signing in, the loaded data may still be a visitor's: wait for this person's own.
      const own = !live.loading && live.db.sessionUserId === s.user.id;
      return { ...live.db, ready: s.ready && own, sessionUserId: s.user.id, users };
    }, [s, live]);
    return { db, user: s.user, ready: s.ready };
  }
  const db = useDb();
  /* eslint-enable react-hooks/rules-of-hooks */
  const user = db.users.find((u) => u.id === db.sessionUserId) ?? null;
  return { db, user, ready: db.ready };
}

export function resetLocalData() {
  cache = blank(true);
  persist(cache);
  emit();
}
