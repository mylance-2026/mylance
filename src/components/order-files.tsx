"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { LIVE } from "@/lib/backend";
import { canAddFiles, filesDeletedOn, ORDER_FILE_DAYS } from "@/lib/domain/order-files";
import type { OrderRec } from "@/lib/demo/store";
import { downloadOrderFile, uploadOrderFiles } from "@/lib/uploads";
import { useResult } from "./toast";

const size = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
const day = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

/** The order's shared files: both sides add and download here, and see when the files will be deleted. */
export function OrderFiles({ order: o, userId, otherName }: { order: OrderRec; userId: string; otherName: string }) {
  const toast = useResult();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const [opening, setOpening] = useState<string | null>(null);
  const files = o.files ?? [];
  const isParty = o.clientId === userId || o.freelancerId === userId;
  const open = canAddFiles(o.status);
  const goes = filesDeletedOn(o.closedAt);
  const gone = goes !== null && goes.getTime() <= now;
  if (goes && !gone && files.length === 0) return null;

  const add = async (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;
    setProgress("Uploading…");
    await toast(
      uploadOrderFiles(o.id, picked, (n) => setProgress(picked.length > 1 ? `Uploading ${n} of ${picked.length}…` : "Uploading…")),
      picked.length > 1 ? "Files shared." : "File shared.",
    );
    setProgress(null);
    if (input.current) input.current.value = "";
  };
  const download = async (id: string, path: string, name: string) => {
    setOpening(id);
    await toast(downloadOrderFile(path, name));
    setOpening(null);
  };

  return (
    <section className="card space-y-4 p-6" aria-labelledby="files-title">
      <h2 id="files-title" className="font-semibold">Files</h2>
      {gone ? (
        <p className="text-sm text-muted">Files are deleted {ORDER_FILE_DAYS} days after an order ends, so none are kept for this one.</p>
      ) : goes ? (
        <p className="text-sm text-warning">These files will be deleted on <strong>{day(goes)}</strong>. Download what you want to keep.</p>
      ) : o.status === "pending_payment" ? (
        <p className="text-sm text-muted">You can both share files here once the order is paid.</p>
      ) : (
        <p className="text-sm text-muted">Share files here instead of by email. Only you, {otherName} and Mylance admins can open them. They are deleted {ORDER_FILE_DAYS} days after the order ends, so download what you want to keep. Open only files you expect: a file that asks for a password or to install something is a warning sign.</p>
      )}

      {!gone && files.length > 0 && (
        <ul className="space-y-2">{files.map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line p-3 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium" title={f.name}>{f.name}</span>
              <span className="block text-xs text-muted">{size(f.sizeBytes)} · {f.uploaderId === userId ? "You" : f.uploaderId === o.clientId ? "Client" : f.uploaderId === o.freelancerId ? "Freelancer" : "Mylance"} · {new Date(f.at).toLocaleDateString()}</span>
            </span>
            <button type="button" className="btn-secondary shrink-0 px-3 py-1.5" disabled={opening === f.id} onClick={() => download(f.id, f.path, f.name)} aria-label={`Download ${f.name}`}><Download size={16} aria-hidden /> <span className="hidden sm:inline">Download</span></button>
          </li>
        ))}</ul>
      )}

      {open && isParty && (
        <div className="space-y-1.5">
          <input ref={input} id="order-files" type="file" multiple className="sr-only" tabIndex={-1} aria-label="Choose files to share" disabled={!LIVE || progress !== null} onChange={(e) => add(e.target.files)} />
          <button type="button" className="btn-secondary" disabled={!LIVE || progress !== null} onClick={() => input.current?.click()}><Upload size={16} aria-hidden /> <span aria-live="polite">{progress ?? "Add files"}</span></button>
          <p className="text-xs text-muted">{LIVE ? "Up to 25 MB per file and 200 MB per order. For anything bigger, share a link in your messages." : "File upload is unavailable in this preview."}</p>
        </div>
      )}
    </section>
  );
}
