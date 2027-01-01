"use client";

import { LIVE } from "./backend";
import * as demo from "./demo/actions";
import type { Res } from "./demo/actions";
import type { ServiceRec } from "./demo/store";
import { BASE_CURRENCY } from "./domain/money";
import { BLOCKED } from "./domain/safety";
import { checkPayoutDetails, type PayoutDetails } from "./domain/payout-account";
import { packageProblem } from "./domain/service-rules";
import { reloadLive } from "./live/data";
import { refreshLiveUser } from "./live/session";
import { supabase } from "./supabase/browser";

/**
 * Every data action the pages use. With Supabase connected they write to the database (its
 * row level security and functions enforce the rules again on the server); otherwise they run
 * in the browser-only preview layer. All return a promise of the same result shape.
 */
export { isPublic, balanceOf } from "./demo/actions";
export type { Res } from "./demo/actions";

const ok = <T,>(data: T): Res<T> => ({ ok: true, data });
const fail = (error: string): Res<never> => ({ ok: false, error });
const local = async <T,>(r: Res<T>): Promise<Res<T>> => r;

/** Database error codes and function exceptions, in plain words. */
const MESSAGES: Record<string, string> = {
  not_allowed: "Please log in with an active account.",
  suspended: "This account is suspended.",
  forbidden: "You are not allowed to do this.",
  not_found: "Not found, or you no longer have access to it.",
  service_unavailable: "This service is not available.",
  own_service: "You cannot buy your own service.",
  package_not_found: "That package no longer exists.",
  requirements_too_short: "Describe what you need (at least 10 characters).",
  not_acceptable: "This proposal can no longer be accepted.",
  reason_too_short: "Explain why (at least 10 characters).",
  use_open_dispute: "Open a dispute instead.",
  system_only: "Only a confirmed payment can do this.",
  no_revisions_left: "No revisions left on this order.",
  delivery_notes_required: "Add delivery notes.",
  not_cancellable: "Cancellation can only be requested on active paid orders.",
  bad_amount: "Enter an amount.",
  insufficient_balance: "That is more than your available balance.",
  self_conversation: "You cannot message yourself.",
  cannot_suspend_self: "You cannot suspend yourself.",
  bad_fee: "Check the fee amounts.",
  payout_currency_required: "Enter the currency the freelancer received (3 letters, e.g. INR).",
  payout_amount_required: "Enter the amount the freelancer received.",
  not_pending: "This payout was already handled.",
  portfolio_limit: "You can list up to 12 portfolio items.",
  illegal_transition: "This step is not possible in the order's current state.",
  packages_required: "Add at least one package with a price.",
  use_refund: "A paid order is refunded, not cancelled.",
  already_started: "The work has already started. Request a cancellation instead.",
  payment_contested: "The client's bank is already handling this payment. Wait until that is settled, so the client is not paid back twice.",
  no_cancellation: "This request was already answered.",
  own_cancellation: "The other side has to answer this request.",
  cancellation_open: "You already asked. The other side has to answer first.",
  payout_details_required: "Add your payout details first.",
  bad_account_email: "Enter the email address of your account.",
  bad_account: "Check your payout details.",
  reserved_name: "That name is reserved. Please choose another one.",
  ...Object.fromEntries(Object.entries(BLOCKED).map(([k, v]) => [`scam_${k}`, v])),
  link_in_title: "A title can't contain a web address. You can put links in the description.",
  blocked_person: "You can't write to this person.",
  messages_paused: "Several of your messages went against our safety rules, so you can't write until tomorrow. Write to support@mylance.in if this is a mistake.",
  open_order_together: "You have an open order together. Finish it or open a dispute first, then you can block them.",
  payout_to_suspended: "This account is suspended, so it can't be paid. Restore it first if the payout is right.",
  payout_details_new: "Your payout details changed in the last 3 days. To protect you from theft, payouts wait 3 days after a change.",
  risky_file: "This file type can carry a virus. Put it in a .zip and try again.",
  rate_limited: "You're doing that too often. Please wait a little and try again.",
};
function explain(e: { message?: string; code?: string } | null): string {
  if (!e) return "Something went wrong. Please try again.";
  if (e.code === "23505") return "That already exists.";
  if (e.code === "42501" || /row-level security/i.test(e.message ?? "")) return "You are not allowed to do this.";
  if (e.code === "23514") return "Some values are not accepted. Check the lengths and amounts.";
  const key = Object.keys(MESSAGES).find((k) => e.message?.startsWith(k));
  return key ? MESSAGES[key] : e.message || "Something went wrong. Please try again.";
}

async function me(): Promise<string | null> {
  const { data } = await supabase().auth.getUser();
  return data.user?.id ?? null;
}
/** Runs a Supabase write, then reloads the page data. */
type DbResult<T> = { data?: T | null; error: { message?: string; code?: string } | null };
async function write<T>(fn: (uid: string) => PromiseLike<DbResult<T>>, opts: { auth?: boolean } = {}): Promise<Res<T>> {
  const uid = await me();
  if (opts.auth !== false && !uid) return fail("Please log in first.");
  const { data, error } = await fn(uid ?? "");
  if (error) return fail(explain(error));
  await reloadLive();
  return ok(data as T);
}
const rpc = <T = unknown,>(name: string, args: Record<string, unknown>) =>
  write<T>(async () => { const r = await supabase().rpc(name, args); return { data: r.data as T, error: r.error }; });

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "service";

// ---------- portfolio & favourites ----------
export async function addPortfolioItem(i: { title: string; url: string; description: string; imageUrl?: string }) {
  if (!LIVE) return local(demo.addPortfolioItem(i));
  if (i.title.trim().length < 2) return fail("Give the item a title.");
  let url = i.url.trim();
  if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
  try { if (url) new URL(url); } catch { return fail("Enter a valid link."); }
  const r = await write((uid) => supabase().from("portfolio_items").insert({ profile_id: uid, title: i.title.trim().slice(0, 80), url, description: i.description.trim().slice(0, 500), image_url: i.imageUrl ?? "" }));
  if (r.ok) await refreshLiveUser();
  return r;
}
export async function removePortfolioItem(id: string) {
  if (!LIVE) return local(demo.removePortfolioItem(id));
  return write(() => supabase().from("portfolio_items").delete().eq("id", id));
}
export async function toggleFavourite(serviceId: string): Promise<Res<boolean>> {
  if (!LIVE) return demo.toggleFavourite(serviceId);
  const uid = await me();
  if (!uid) return fail("Log in to save favourites.");
  const sb = supabase();
  const { data: existing } = await sb.from("favourites").select("service_id").eq("user_id", uid).eq("service_id", serviceId).maybeSingle();
  const { error } = existing
    ? await sb.from("favourites").delete().eq("user_id", uid).eq("service_id", serviceId)
    : await sb.from("favourites").insert({ user_id: uid, service_id: serviceId });
  if (error) return fail(explain(error));
  await reloadLive();
  return ok(!existing);
}

// ---------- services ----------
type ServiceInput = Omit<ServiceRec, "id" | "slug" | "sellerId" | "status" | "moderation" | "createdAt"> & { id?: string };
/** `publish`: true puts it online, false makes it a draft, "keep" leaves it online, paused or draft as it was. */
export async function saveService(i: ServiceInput, publish: boolean | "keep"): Promise<Res<string>> {
  if (!LIVE) return demo.saveService(i, publish);
  if (i.title.trim().length < 5) return fail("Title must be at least 5 characters.");
  if (!i.categorySlug) return fail("Choose a category.");
  if (i.description.trim().length < 20) return fail("Describe the service in at least 20 characters.");
  const problem = packageProblem(i.packages);
  if (problem) return fail(problem);
  // One database call, so the service and its packages are saved together or not at all.
  const { data: slug, error } = await supabase().rpc("save_service", {
    p_id: i.id ?? null, p_slug: slugify(i.title), p_category: i.categorySlug, p_title: i.title.trim().slice(0, 120), p_description: i.description.trim().slice(0, 8000),
    p_tags: i.tags.slice(0, 10), p_requirements: i.requirements.trim().slice(0, 5000), p_cover: i.coverUrl ?? null, p_status: publish === "keep" ? null : publish ? "published" : "draft",
    p_packages: i.packages.map((p) => ({ tier: p.tier, price_minor: p.priceMinor, delivery_days: p.deliveryDays, revisions: p.revisions, description: p.description, features: p.features })),
  });
  if (error) return fail(explain(error));
  await Promise.all([reloadLive(), refreshLiveUser()]);
  return ok(slug as string);
}
export async function setServiceStatus(id: string, status: ServiceRec["status"]) {
  if (!LIVE) return local(demo.setServiceStatus(id, status));
  return write((uid) => supabase().from("services").update({ status }).eq("id", id).eq("seller_id", uid));
}
export async function moderateService(id: string, approve: boolean) {
  if (!LIVE) return local(demo.moderateService(id, approve));
  return rpc("admin_moderate_service", { p_service: id, p_decision: approve ? "approved" : "rejected" });
}

// ---------- orders ----------
export async function placeServiceOrder(serviceId: string, tier: string, requirements: string): Promise<Res<string>> {
  if (!LIVE) return demo.placeServiceOrder(serviceId, tier, requirements);
  return rpc<string>("place_service_order", { p_service: serviceId, p_tier: tier, p_requirements: requirements });
}
/** Preview only: a local test payment, with or without the discount for European cards and bank transfers. */
export async function payOrderLocal(id: string, discounted: boolean): Promise<Res<undefined>> {
  if (LIVE) return fail("Use the payment form.");
  const r = demo.payOrderLocal(id, discounted);
  return r.ok ? ok(undefined) : r;
}
/** Asks the server to price, start or finish a payment (src/app/api/checkout/route.ts). */
export async function checkout<T>(body: Record<string, unknown>): Promise<Res<T>> {
  const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const json = (await res?.json().catch(() => null)) as (T & { error?: string }) | null;
  return res?.ok && json ? ok(json) : fail(json?.error ?? "The payment could not go through. Please try again.");
}
export const refreshOrders = () => reloadLive();
const move = (id: string, to: string, note = "") => rpc("order_transition", { p_order: id, p_to: to, p_note: note });
export async function startOrder(id: string) { return LIVE ? move(id, "in_progress") : local(demo.startOrder(id)); }
export async function deliverOrder(id: string, notes: string) {
  if (!LIVE) return local(demo.deliverOrder(id, notes));
  if (notes.trim().length < 3) return fail("Add delivery notes.");
  return move(id, "delivered", notes.trim());
}
export async function approveOrder(id: string) { return LIVE ? move(id, "completed") : local(demo.approveOrder(id)); }
export async function requestRevision(id: string, note: string) { return LIVE ? move(id, "revision_requested", note.trim()) : local(demo.requestRevision(id, note)); }
export async function cancelOrder(id: string) { return LIVE ? move(id, "cancelled") : local(demo.cancelOrder(id)); }
export async function requestCancellation(id: string, reason: string) {
  if (!LIVE) return local(demo.requestCancellation(id, reason));
  return rpc("request_cancellation", { p_order: id, p_reason: reason });
}
export async function answerCancellation(id: string, accept: boolean) {
  if (!LIVE) return local(demo.answerCancellation(id, accept));
  return rpc("answer_cancellation", { p_order: id, p_accept: accept });
}
export async function declineOrder(id: string, reason: string) {
  if (!LIVE) return local(demo.declineOrder(id, reason));
  return rpc("decline_order", { p_order: id, p_reason: reason });
}
export async function refundOrder(id: string, reason: string) {
  if (!LIVE) return local(demo.refundOrder(id, reason));
  return rpc("admin_refund_order", { p_order: id, p_reason: reason });
}
export async function releaseEarnings(id: string) {
  if (!LIVE) return local(demo.releaseEarnings(id));
  return rpc("admin_release_earnings", { p_order: id });
}
export async function openDispute(id: string, reason: string) {
  if (!LIVE) return local(demo.openDispute(id, reason));
  return rpc("open_dispute", { p_order: id, p_reason: reason });
}
/** "refunded" also sends the money back: the server does it through Stripe within a minute (src/lib/server/refunds.ts). */
export async function resolveDispute(id: string, outcome: "completed" | "refunded") {
  if (!LIVE) return local(demo.resolveDispute(id, outcome));
  return rpc("resolve_dispute", { p_dispute: id, p_outcome: outcome });
}

// ---------- projects & proposals ----------
type ProjectInput = { title: string; description: string; categorySlug: string; skills: string[]; budgetType: "fixed" | "hourly"; minMinor: number; maxMinor: number; currency: string; deadline: string };
export async function saveProject(i: ProjectInput, publish: boolean): Promise<Res<string>> {
  if (!LIVE) return demo.saveProject(i, publish);
  if (i.title.trim().length < 5) return fail("Title must be at least 5 characters.");
  if (i.description.trim().length < 20) return fail("Describe the project in at least 20 characters.");
  if (!i.categorySlug) return fail("Choose a category.");
  if (i.maxMinor < i.minMinor) return fail("Maximum budget must be at least the minimum.");
  return write<string>(async (uid) => {
    const r = await supabase().from("projects").insert({
      owner_id: uid, category_slug: i.categorySlug, title: i.title.trim().slice(0, 150), description: i.description.trim().slice(0, 10000),
      skills: i.skills.slice(0, 20), budget_type: i.budgetType, budget_min_minor: i.minMinor, budget_max_minor: i.maxMinor,
      currency: BASE_CURRENCY, deadline: i.deadline || null, status: publish ? "published" : "draft",
    }).select("id").single();
    return { data: r.data?.id as string, error: r.error };
  });
}
export async function publishProject(id: string) {
  if (!LIVE) return local(demo.publishProject(id));
  return write((uid) => supabase().from("projects").update({ status: "published" }).eq("id", id).eq("owner_id", uid));
}
export async function cancelProject(id: string) {
  if (!LIVE) return local(demo.cancelProject(id));
  return write((uid) => supabase().from("projects").update({ status: "cancelled" }).eq("id", id).eq("owner_id", uid));
}
export async function submitProposal(i: { projectId: string; cover: string; priceMinor: number; days: number }) {
  if (!LIVE) return local(demo.submitProposal(i));
  if (i.cover.trim().length < 20) return fail("Cover letter must be at least 20 characters.");
  if (!(i.priceMinor > 0) || !(i.days >= 1)) return fail("Enter a price and delivery time.");
  const r = await write((uid) => supabase().from("proposals").insert({
    project_id: i.projectId, freelancer_id: uid, cover_letter: i.cover.trim().slice(0, 5000), price_minor: i.priceMinor,
    currency: BASE_CURRENCY, delivery_days: i.days, status: "submitted",
  }));
  if (!r.ok && /already exists/.test(r.error)) return fail("You already have an active proposal on this project.");
  if (!r.ok && /not allowed/.test(r.error)) return fail("This project is not open for proposals, or it is your own project.");
  return r;
}
export async function setProposalStatus(id: string, status: "viewed" | "shortlisted" | "rejected" | "withdrawn") {
  if (!LIVE) return local(demo.setProposalStatus(id, status));
  return write(() => supabase().from("proposals").update({ status }).eq("id", id));
}
export async function acceptProposal(id: string): Promise<Res<string>> {
  if (!LIVE) return demo.acceptProposal(id);
  return rpc<string>("accept_proposal", { p_proposal: id });
}

// ---------- messaging ----------
export async function startConversation(otherId: string, context: string): Promise<Res<string>> {
  if (!LIVE) return demo.startConversation(otherId, context);
  return rpc<string>("start_conversation", { p_other: otherId, p_context: context });
}
export async function sendMessage(convId: string, text: string) {
  if (!LIVE) return local(demo.sendMessage(convId, text));
  const t = text.trim();
  if (!t) return fail("Write a message first.");
  if (t.length > 4000) return fail("Message is too long.");
  return write(async (uid) => {
    const sb = supabase();
    const { data, error } = await sb.rpc("send_message", { p_conversation: convId, p_body: t });
    const r = { data: null, error: error ?? (data === "sent" ? null : { message: String(data) }) };
    if (!r.error) await sb.from("conversation_reads").upsert({ conversation_id: convId, user_id: uid, read_at: new Date().toISOString() });
    return r;
  });
}
export async function markConversationRead(convId: string) {
  if (!LIVE) return demo.markConversationRead(convId);
  const uid = await me();
  if (!uid) return;
  await supabase().from("conversation_reads").upsert({ conversation_id: convId, user_id: uid, read_at: new Date().toISOString() });
  await reloadLive();
}

// ---------- reviews, notifications, reports, contact ----------
export async function submitReview(orderId: string, rating: number, text: string) {
  if (!LIVE) return local(demo.submitReview(orderId, rating, text));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail("Choose a rating from 1 to 5.");
  const uid = await me();
  if (!uid) return fail("Please log in first.");
  const { data: o } = await supabase().from("orders").select("client_id, freelancer_id, status").eq("id", orderId).maybeSingle();
  if (!o) return fail("Order not found.");
  if (o.status !== "completed") return fail("You can review only completed orders.");
  const to = o.client_id === uid ? o.freelancer_id : o.client_id;
  const r = await write(() => supabase().from("reviews").insert({ order_id: orderId, from_id: uid, to_id: to, rating, text: text.trim().slice(0, 2000) }));
  return !r.ok && /already exists/.test(r.error) ? fail("You already reviewed this order.") : r;
}
export async function markNotifRead(id: string) {
  if (!LIVE) return local(demo.markNotifRead(id));
  return write((uid) => supabase().from("notifications").update({ read: true }).eq("id", id).eq("user_id", uid));
}
export async function markAllNotifsRead() {
  if (!LIVE) return local(demo.markAllNotifsRead());
  return write((uid) => supabase().from("notifications").update({ read: true }).eq("user_id", uid).eq("read", false));
}
export async function reportService(serviceId: string, reason: string) {
  if (!LIVE) return local(demo.reportService(serviceId, reason));
  if (reason.trim().length < 10) return fail("Tell us what is wrong (at least 10 characters).");
  return write((uid) => supabase().from("reports").insert({ reporter_id: uid, service_id: serviceId, reason: reason.trim().slice(0, 1000) }));
}
/** Reports a person, with the last messages of your conversation or the project it is about. */
export async function reportPerson(userId: string, reason: string, about: { conversationId?: string; projectId?: string } = {}) {
  if (!LIVE) return local(demo.reportPerson(userId, reason, about));
  return rpc("report_person", { p_user: userId, p_reason: reason.trim(), p_conversation: about.conversationId ?? null, p_project: about.projectId ?? null });
}
export async function setBlocked(userId: string, blocked: boolean) {
  if (!LIVE) return local(demo.setBlocked(userId, blocked));
  return rpc("set_user_blocked", { p_user: userId, p_blocked: blocked });
}
export async function resolveFlag(id: string) {
  if (!LIVE) return local(demo.resolveFlag(id));
  return rpc("admin_resolve_flag", { p_flag: id });
}
export async function resolveReport(id: string) {
  if (!LIVE) return local(demo.resolveReport(id));
  return rpc("admin_resolve_report", { p_report: id });
}
export async function sendContact(name: string, email: string, message: string) {
  if (!LIVE) return local(demo.sendContact(name, email, message));
  if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email) || message.trim().length < 10) return fail("Fill in your name, a valid email and a message of at least 10 characters.");
  const { error } = await supabase().from("contact_messages").insert({ name: name.trim().slice(0, 100), email: email.trim().slice(0, 200), message: message.trim().slice(0, 4000) });
  return error ? fail(explain(error)) : ok(undefined);
}

// ---------- payouts ----------
export async function savePayoutAccount(i: PayoutDetails) {
  if (!LIVE) return local(demo.savePayoutAccount(i));
  const c = checkPayoutDetails(i);
  if (!c.ok) return fail(c.error);
  return rpc("save_payout_account", { p_method: c.data.method, p_holder: c.data.holder, p_account: c.data.account, p_bank_code: c.data.bankCode, p_country: c.data.country });
}
export async function requestPayout(amountMinor: number, currency = BASE_CURRENCY) {
  if (!LIVE) return local(demo.requestPayout(amountMinor, currency));
  if (!(amountMinor > 0)) return fail("Enter an amount.");
  return rpc("request_payout", { p_amount: amountMinor, p_currency: currency });
}
export type PayoutReview = { feeMinor: number; payoutCurrency: string; payoutAmountMinor: number; fxRate?: number; provider: string; ref: string; note?: string };
export async function reviewPayout(id: string, approve: boolean, sent?: PayoutReview) {
  if (!LIVE) return local(demo.reviewPayout(id, approve));
  return rpc("admin_review_payout", {
    p_payout: id, p_status: approve ? "paid" : "rejected", p_fee: sent?.feeMinor ?? 0,
    p_payout_currency: sent?.payoutCurrency ?? null, p_payout_amount: sent?.payoutAmountMinor ?? null,
    p_fx_rate: sent?.fxRate ?? null, p_provider: sent?.provider ?? "", p_ref: sent?.ref ?? "", p_note: sent?.note ?? "",
  });
}

// ---------- admin ----------
export async function setSuspended(userId: string, suspended: boolean) {
  if (!LIVE) return local(demo.setSuspended(userId, suspended));
  return rpc("admin_set_suspended", { p_user: userId, p_suspended: suspended });
}
export async function updateSettings(clientFeeBps: number, freelancerFeeBps: number, requireModeration: boolean, clientDiscountBps: number, clientMinFeeMinor: number, small: { belowMinor: number; extraMinor: number; discountFromMinor: number }) {
  if (!LIVE) return local(demo.updateSettings(clientFeeBps, freelancerFeeBps, requireModeration, clientDiscountBps, clientMinFeeMinor, small));
  for (const v of [clientFeeBps, freelancerFeeBps]) if (!Number.isInteger(v) || v < 0 || v > 10000) return fail("Fee must be between 0% and 100%.");
  if (!Number.isInteger(clientDiscountBps) || clientDiscountBps < 0 || clientDiscountBps > clientFeeBps) return fail("The discount cannot be more than the client fee.");
  if ([clientMinFeeMinor, small.belowMinor, small.extraMinor, small.discountFromMinor].some((v) => !Number.isInteger(v) || v < 0 || v > 100000)) return fail("Enter a valid minimum fee.");
  return rpc("admin_update_settings", { p_client_bps: clientFeeBps, p_freelancer_bps: freelancerFeeBps, p_require_moderation: requireModeration, p_client_discount_bps: clientDiscountBps, p_client_min_fee_minor: clientMinFeeMinor, p_client_small_below_minor: small.belowMinor, p_client_small_extra_minor: small.extraMinor, p_client_discount_from_minor: small.discountFromMinor });
}
export async function setAutoCompleteDays(days: number) {
  if (!LIVE) return ok(undefined);
  if (!Number.isInteger(days) || days < 1 || days > 30) return fail("Choose between 1 and 30 days.");
  return rpc("admin_set_auto_complete_days", { p_days: days });
}
export async function claimAdminLocal() {
  if (!LIVE) return local(demo.claimAdminLocal());
  return fail("Admin rights are granted by the site owner in the database.");
}
