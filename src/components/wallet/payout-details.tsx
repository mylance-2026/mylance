"use client";

import { useState, type FormEvent } from "react";
import { savePayoutAccount } from "@/lib/data";
import type { PayoutAccount } from "@/lib/demo/store";
import { COUNTRY_CODES } from "@/lib/domain/countries";
import { maskedAccount, METHODS, type PayoutDetails } from "@/lib/domain/payout-account";
import { useResult } from "@/components/toast";
import { Field } from "@/components/ui";

const names = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRIES = COUNTRY_CODES.map((c) => [c, names.of(c) ?? c] as const).sort((a, b) => a[1].localeCompare(b[1]));

/** Where the money goes, in one line, with a way to change it. */
export function PayoutTarget({ account, onEdit }: { account: PayoutAccount; onEdit: () => void }) {
  return (
    <p className="flex items-center justify-between gap-3 rounded-xl bg-fg/5 px-3 py-2 text-sm">
      <span className="min-w-0"><span className="block text-xs text-muted">To your {account.method === "bank" ? "bank account" : `${METHODS[account.method]} account`}</span><span className="block truncate">{maskedAccount(account)}</span></span>
      <button type="button" onClick={onEdit} className="shrink-0 text-xs font-semibold text-accent hover:underline">Change</button>
    </p>
  );
}

/** Asks a freelancer where to send the money, before the first payout. */
export function PayoutDetailsForm({ account, country, onDone }: { account?: PayoutAccount; country: string; onDone: () => void }) {
  const toast = useResult();
  const [method, setMethod] = useState<PayoutDetails["method"]>(account?.method ?? "bank");
  const [from, setFrom] = useState(account?.country ?? (COUNTRY_CODES.includes(country) ? country : ""));
  const [saving, setSaving] = useState(false);
  const kept = account?.method === method ? account : undefined;
  const bank = method === "bank";

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "");
    setSaving(true);
    const saved = await toast(savePayoutAccount({ method, holder: v("holder"), account: v("account"), bankCode: v("bankCode"), country: from }), "Payout details saved.");
    setSaving(false);
    if (saved) onDone();
  };
  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="font-semibold">{account ? "Change your payout details" : "Where should we send your money?"}</h2>
      <Field id="method" label="How you want to be paid">
        <select id="method" value={method} onChange={(e) => setMethod(e.target.value as PayoutDetails["method"])} className="input">{Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </Field>
      <Field id="payCountry" label="Country of the account">
        <select id="payCountry" value={from} onChange={(e) => setFrom(e.target.value)} required className="input"><option value="" disabled>Select a country</option>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
      </Field>
      <Field id="holder" label="Full name on the account"><input id="holder" name="holder" defaultValue={account?.holder} minLength={2} maxLength={120} autoComplete="name" required className="input" /></Field>
      <div key={method} className="space-y-3">
        {bank ? (
          <>
            <Field id="account" label="Account number or IBAN"><input id="account" name="account" defaultValue={kept?.account} autoComplete="off" required className="input" /></Field>
            <Field id="bankCode" label={from === "IN" ? "IFSC code" : "Bank code (BIC/SWIFT or routing number)"}><input id="bankCode" name="bankCode" defaultValue={kept?.bankCode} autoComplete="off" required className="input" /></Field>
          </>
        ) : <Field id="account" label={`Email of your ${METHODS[method]} account`}><input id="account" name="account" type="email" defaultValue={kept?.account} required className="input" /></Field>}
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? "Saving…" : "Save"}</button>
        {account && <button type="button" onClick={onDone} className="btn-secondary">Back</button>}
      </div>
      <p className="text-xs text-muted">Only you and the Mylance team can see this. We use it only to send you your money.</p>
    </form>
  );
}
