"use client";

import { useState } from "react";
import { Ban, Flag } from "lucide-react";
import { reportPerson, setBlocked } from "@/lib/data";
import { useSession } from "@/lib/demo/store";
import { Field } from "./ui";
import { useResult } from "./toast";

const REASONS = ["Asked me to pay or work outside Mylance", "Asked for a code, password or card number", "Pretends to be someone else", "Rude or threatening", "Spam", "Something else"];

/** "Report" and "Block" for one person. In a conversation, the last messages go with the report as proof. */
export function PersonSafety({ userId, name, conversationId, projectId, block = true, compact }: { userId: string; name: string; conversationId?: string; projectId?: string; block?: boolean; compact?: boolean }) {
  const { db, user } = useSession();
  const toast = useResult();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [more, setMore] = useState("");
  const [sending, setSending] = useState(false);
  if (!user || user.id === userId) return null;
  const blocked = db.blocks.includes(userId);
  const size = compact ? "btn-secondary px-3 py-1.5 text-xs" : "btn-secondary";

  const send = async () => {
    setSending(true);
    const sent = await toast(reportPerson(userId, more.trim() ? `${reason}: ${more.trim()}` : reason, { conversationId, projectId }), "Report sent. We will look at it. Thank you.");
    setSending(false);
    if (sent) { setOpen(false); setReason(""); setMore(""); }
  };
  const toggleBlock = () => {
    if (!blocked && !confirm(`Block ${name}? You will no longer be able to write to each other or order from each other. They are not told.`)) return;
    void toast(setBlocked(userId, !blocked), blocked ? `${name} is unblocked.` : `${name} is blocked.`);
  };

  return (
    <div className={open ? "w-full" : ""}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={size} aria-expanded={open} onClick={() => setOpen(!open)}><Flag size={14} aria-hidden /> Report</button>
        {block && <button type="button" className={size} onClick={toggleBlock}><Ban size={14} aria-hidden /> {blocked ? "Unblock" : "Block"}</button>}
      </div>
      {open && (
        <div className="mt-3 space-y-3 rounded-2xl border border-line p-4">
          <Field id={`why-${userId}`} label={`What is wrong with ${name}?`}>
            <select id={`why-${userId}`} value={reason} onChange={(e) => setReason(e.target.value)} className="input"><option value="" disabled>Choose a reason</option>{REASONS.map((r) => <option key={r} value={r}>{r}</option>)}</select>
          </Field>
          <Field id={`more-${userId}`} label="Tell us more (optional)"><textarea id={`more-${userId}`} rows={2} maxLength={900} value={more} onChange={(e) => setMore(e.target.value)} className="input" /></Field>
          {conversationId && <p className="text-xs text-muted">The last 30 messages of this conversation are sent to the Mylance team with your report.</p>}
          <button type="button" className="btn-primary" disabled={sending || !reason || (reason === "Something else" && more.trim().length < 5)} onClick={send}>{sending ? "Sending…" : "Send report"}</button>
        </div>
      )}
    </div>
  );
}
