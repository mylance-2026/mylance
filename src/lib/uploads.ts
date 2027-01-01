"use client";

import type { Res } from "./demo/actions";
import { supabase } from "./supabase/browser";
import { reloadLive } from "./live/data";
import { RISKY_FILE } from "./domain/safety";

/**
 * Uploads to Supabase Storage. Images (profile photos, service covers, portfolio) go to the public
 * "public-images" bucket under the uploader's own folder; order files go to the private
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

async function uploadOrderFile(orderId: string, uid: string, file: File): Promise<Res<undefined>> {
  if (file.size === 0) return { ok: false, error: `${file.name} is empty.` };
  if (RISKY_FILE.test(file.name.replace(/[. ]+$/, ""))) return { ok: false, error: `${file.name}: this file type can carry a virus. Put it in a .zip and try again.` };
  if (file.size > MAX_FILE) return { ok: false, error: `${file.name} is larger than 25 MB.` };
  const sb = supabase();
  const path = `${orderId}/${rid()}-${safeName(file.name)}`;
  const { data: left } = await sb.rpc("order_storage_left", { p_order: orderId });
  if (typeof left === "number" && file.size > left) return { ok: false, error: `${file.name} does not fit: an order can hold 200 MB of files.` };
  const up = await sb.storage.from("order-files").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (up.error) return { ok: false, error: `Could not upload ${file.name}. Check your connection and try again.` };
  const row = await sb.from("order_files").insert({ order_id: orderId, uploader_id: uid, path, name: file.name.slice(0, 200), size_bytes: file.size });
  if (row.error) return { ok: false, error: `Could not save ${file.name}. Please try again.` };
  return { ok: true, data: undefined };
}

/** Shares files on an order, one after another. A file that fails does not stop the others; the first problem is reported. */
export async function uploadOrderFiles(orderId: string, files: File[], onStart?: (n: number) => void): Promise<Res<undefined>> {
  const { data: auth } = await supabase().auth.getUser();
  if (!auth.user) return { ok: false, error: "Please log in first." };
  const errors: string[] = [];
  for (const [i, f] of files.entries()) {
    onStart?.(i + 1);
    const r = await uploadOrderFile(orderId, auth.user.id, f).catch(() => ({ ok: false as const, error: `Could not upload ${f.name}. Check your connection and try again.` }));
    if (!r.ok) errors.push(r.error);
  }
  await reloadLive();
  if (!errors.length) return { ok: true, data: undefined };
  return { ok: false, error: errors.length > 1 ? `${errors[0]} ${errors.length - 1} more could not be shared.` : errors[0] };
}

/** Downloads a file under its original name, through a link valid for 10 minutes. No new tab, so pop-up blockers do not stop it. */
export async function downloadOrderFile(path: string, name: string): Promise<Res<undefined>> {
  const { data } = await supabase().storage.from("order-files").createSignedUrl(path, 600, { download: name });
  if (!data?.signedUrl) return { ok: false, error: "Could not open the file. It may have been deleted." };
  const a = document.createElement("a");
  a.href = data.signedUrl;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  return { ok: true, data: undefined };
}
