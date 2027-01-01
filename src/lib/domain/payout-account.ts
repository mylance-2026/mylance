import type { PayoutAccount } from "../demo/store";

export type PayoutDetails = Omit<PayoutAccount, "userId">;
export const METHODS: Record<PayoutDetails["method"], string> = { bank: "Bank account", wise: "Wise", payoneer: "Payoneer" };

/** Tidies what was typed and says what is wrong. The database checks the same rules again. */
export function checkPayoutDetails(i: PayoutDetails): { ok: true; data: PayoutDetails } | { ok: false; error: string } {
  const bank = i.method === "bank";
  const d = {
    method: i.method, holder: i.holder.trim(), country: i.country,
    account: bank ? i.account.replace(/[\s-]/g, "").toUpperCase() : i.account.trim(),
    bankCode: bank ? i.bankCode.replace(/\s/g, "").toUpperCase() : "",
  };
  const no = (error: string) => ({ ok: false as const, error });
  if (!METHODS[d.method]) return no("Choose how you want to be paid.");
  if (d.holder.length < 2 || d.holder.length > 120) return no("Enter the full name on the account.");
  if (!/^[A-Z]{2}$/.test(d.country)) return no("Choose the country of the account.");
  if (bank && !/^[A-Z0-9]{6,34}$/.test(d.account)) return no("Check the account number: letters and digits only.");
  if (bank && d.country === "IN" && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(d.bankCode)) return no("Check the IFSC code: 11 characters, for example HDFC0001234.");
  if (bank && !/^[A-Z0-9]{4,20}$/.test(d.bankCode)) return no("Enter the bank code (BIC/SWIFT, IFSC or routing number).");
  if (!bank && !/^\S+@\S+\.\S+$/.test(d.account)) return no(`Enter the email address of your ${METHODS[d.method]} account.`);
  return { ok: true, data: d };
}

/** One line, for the owner who sends the money and for the freelancer who checks it. */
export const payoutLine = (d: PayoutDetails) => [METHODS[d.method], d.holder, d.account, d.bankCode, d.country].filter(Boolean).join(" · ");
/** Only the end of the account number, for the freelancer's own page. */
export const maskedAccount = (d: PayoutDetails) => (d.method === "bank" ? `•••• ${d.account.slice(-4)}` : d.account);
