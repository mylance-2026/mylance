"use client";

import { useEffect, useState } from "react";
import { LIVE } from "@/lib/backend";
import { useDb } from "@/lib/demo/store";
import { supabase } from "@/lib/supabase/browser";
import { Loading } from "./guards";
import { useResult } from "./toast";

interface Row { email: string; name: string; is_client: boolean; is_freelancer: boolean; agreed_at: string }

/** A cell for a spreadsheet: quoted, and never read as a formula. */
const cell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
const roles = (r: Row) => [r.is_client && "client", r.is_freelancer && "freelancer"].filter(Boolean).join(", ");

/** Everyone who agreed to news and confirmed their address: the only people news may go to. */
export function AdminNews() {
  const db = useDb();
  const toast = useResult();
  const [live, setLive] = useState<Row[] | null | undefined>(undefined);
  useEffect(() => {
    if (!LIVE) return;
    let stale = false;
    void supabase().rpc("news_list").then(({ data, error }) => { if (!stale) setLive(error ? null : (data as Row[])); });
    return () => { stale = true; };
  }, []);
  const rows = LIVE ? live : db.users.filter((u) => u.news && !u.suspended).map((u): Row => ({ email: u.email, name: u.name, is_client: u.isClient, is_freelancer: u.isFreelancer, agreed_at: u.createdAt }));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText((rows ?? []).map((r) => r.email).join("\n"));
      toast({ ok: true, data: undefined }, "Addresses copied.");
    } catch { toast({ ok: false, error: "Your browser did not allow copying. Download the list instead." }); }
  };
  const download = () => {
    const csv = [["Email", "Name", "Role", "Agreed on"], ...(rows ?? []).map((r) => [r.email, r.name, roles(r), r.agreed_at.slice(0, 10)])].map((l) => l.map(cell).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    a.download = `mylance-news-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">News list</h1>
        {!!rows?.length && <div className="flex gap-2">
          <button type="button" onClick={copy} className="btn-secondary px-4 py-2">Copy addresses</button>
          <button type="button" onClick={download} className="btn-primary px-4 py-2">Download list</button>
        </div>}
      </div>
      <p className="mb-4 text-sm text-muted">People who ticked the news box and confirmed their email. Take a fresh list before each sending: anyone who changed their mind is no longer on it.</p>
      {rows === undefined ? <Loading />
        : rows === null ? <p className="card p-6 text-sm text-muted">The list could not be loaded. If the site was just updated, the database update for news may still be missing.</p>
        : rows.length === 0 ? <p className="card p-6 text-sm text-muted">Nobody yet.</p>
        : <div className="card overflow-x-auto"><table className="w-full text-left text-sm">
            <caption className="sr-only">News list</caption>
            <thead><tr className="border-b border-line text-muted">{["Email", "Name", "Role", "Agreed on"].map((c) => <th key={c} scope="col" className="whitespace-nowrap px-5 py-3 font-medium">{c}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.email} className="border-b border-line last:border-0"><td className="copyable px-5 py-3">{r.email}</td><td className="px-5 py-3">{r.name}</td><td className="px-5 py-3">{roles(r)}</td><td className="whitespace-nowrap px-5 py-3">{new Date(r.agreed_at).toLocaleDateString("en-GB")}</td></tr>)}</tbody>
          </table></div>}
    </>
  );
}
