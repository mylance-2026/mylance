"use client";

import type { Res } from "./demo/actions";
import { supabase } from "./supabase/browser";
import { reloadLive } from "./live/data";

/**
 * Uploads to Supabase Storage. Images (profile photos, service covers, portfolio) go to the public
 * "public-images" bucket under the uploader's own folder; delivery files go to the private
 * "order-files" bucket under the order's folder and are opened through short-lived signed links.
 * The database's storage rules enforce who may write where; these checks only give clearer messages.
 */
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_FILE = 25 * 1024 * 1024;

const ext = (name: string) => (name.match(/\.[a-z0-9]{1,8}$/i)?.[0] ?? "").toLowerCase();
const safeName = (name: string) => name.normalize("NFKD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "-").slice(-120) || "file";
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2));

export async function uploadImage(file: File, kind: "avatar" | "cover" | "portfolio"): Promise<Res<string>> {
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false, error: "Use a PNG, JPG or WebP image." };
  if (file.size > MAX_IMAGE) return { ok: false, error: "That image is larger than 5 MB." };
  const sb = supabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return { ok: false, error: "Please log in first." };
  const path = `${auth.user.id}/${kind}-${rid()}${ext(file.name)}`;
  const { error } = await sb.storage.from("public-images").upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) return { ok: false, error: "Upload failed. Please try again." };
  return { ok: true, data: sb.storage.from("public-images").getPublicUrl(path).data.publicUrl };
}

export async function uploadOrderFile(orderId: string, file: File): Promise<Res<undefined>> {
  if (file.size === 0) return { ok: false, error: `${file.name} is empty.` };
  if (file.size > MAX_FILE) return { ok: false, error: `${file.name} is larger than 25 MB.` };
  const sb = supabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return { ok: false, error: "Please log in first." };
  const path = `${orderId}/${rid()}-${safeName(file.name)}`;
  const up = await sb.storage.from("order-files").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (up.error) return { ok: false, error: `Could not upload ${file.name}.` };
  const row = await sb.from("order_files").insert({ order_id: orderId, uploader_id: auth.user.id, path, name: file.name.slice(0, 200), size_bytes: file.size });
  if (row.error) return { ok: false, error: `Could not save ${file.name}.` };
  await reloadLive();
  return { ok: true, data: undefined };
}

/** A download link valid for 10 minutes. */
export async function orderFileLink(path: string): Promise<string | null> {
  const { data } = await supabase().storage.from("order-files").createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
