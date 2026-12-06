"use client";

import { useRef, useState } from "react";
import { ImageIcon, Upload, X } from "lucide-react";
import { LIVE } from "@/lib/backend";
import { uploadImage } from "@/lib/uploads";
import { useResult } from "./toast";

/**
 * Image upload field. With Supabase connected it uploads at once and hands back the image's
 * public address; in preview mode file storage does not exist, so the field stays disabled.
 */
export function UploadPicker({
  id, label, hint, kind, value, onChange, accept = "image/png,image/jpeg,image/webp",
}: { id: string; label: string; hint: string; kind: "avatar" | "cover" | "portfolio"; value?: string; onChange?: (url: string) => void; accept?: string }) {
  const toast = useResult();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const enabled = LIVE && Boolean(onChange);

  const pick = async (file: File | undefined) => {
    if (!file || !onChange) return;
    setBusy(true);
    const r = await uploadImage(file, kind);
    setBusy(false);
    if (input.current) input.current.value = "";
    if (toast(r)) onChange((r as { data: string }).data);
  };

  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-dashed border-line p-4">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className={`${kind === "avatar" ? "h-16 w-16 rounded-2xl" : "h-16 w-28 rounded-xl"} object-cover ring-1 ring-white/10`} />
        ) : (
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-elevated text-muted">{enabled ? <ImageIcon size={20} aria-hidden /> : <Upload size={18} aria-hidden />}</span>
        )}
        <input ref={input} id={id} type="file" accept={accept} disabled={!enabled || busy} onChange={(e) => pick(e.target.files?.[0])} className="max-w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-primary/20 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-fg" />
        {busy && <span className="text-sm text-muted" aria-live="polite">Uploading…</span>}
        {value && onChange && !busy && (
          <button type="button" onClick={() => onChange("")} className="ml-auto inline-flex items-center gap-1 text-sm text-muted hover:text-danger"><X size={14} aria-hidden /> Remove</button>
        )}
      </div>
      <p className="mt-1.5 text-xs text-muted">{hint}{enabled ? "" : " Uploads are unavailable in this preview."}</p>
    </div>
  );
}
