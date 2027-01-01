/**
 * Spots the usual marketplace scams in a text: taking people off the site, asking for money outside it,
 * fake Mylance staff and links, and asking for codes or card numbers.
 *
 * The database applies the same patterns (scam_kinds in supabase/migrations/0022_anti_scam.sql) and has the
 * last word; here they give the warning under a received message and run the preview. In SQL \b is written \y.
 * safety.test.ts checks that both sides agree, so change them together.
 */
export type ScamKind =
  | "contact" | "payment_details" | "card" | "phishing" | "fake_staff"
  | "pay_outside" | "move_chat" | "code_request" | "advance_fee";

const APPS = "(whats\\s?app|telegram|signal|discord|skype|wechat|viber)";
const TLD = "(com|net|org|co|io|app|shop|site|online|info|support|help|fr|xyz|top|live|click|link|me|pro|dev|us|uk)";

/** [kind, pattern, case sensitive] */
export const PATTERNS: [ScamKind, string, boolean?][] = [
  // Email addresses, phone numbers and messenger links.
  ["contact", "\\b(?!git@)[a-z0-9._%+-]+@[a-z0-9-]+(\\.[a-z0-9-]+)*\\.[a-z]{2,}"],
  ["contact", "[a-z0-9._%+-]{2,}\\s*[([{]\\s*at\\s*[)\\]}]\\s*[a-z0-9-]{2,}"],
  ["contact", "[a-z0-9._%+-]{2,}\\s+at\\s+(gmail|hotmail|outlook|yahoo|icloud|proton|protonmail)\\s*(\\.|dot|[([]dot[)\\]])\\s*[a-z]{2,}"],
  ["contact", "\\+\\s?\\d[\\d\\s().-]{7,16}\\d"],
  ["contact", "\\b(phone|mobile|whats\\s?app|telegram|call me|text me|my number|tel|signal|viber)\\b[^\\n\\d]{0,25}(?!20\\d\\d[-./])\\d[\\d\\s().-]{7,14}\\d"],
  ["contact", "(?<!\\d)0[1-9](\\d{8}|(\\s\\d\\d){4}|(\\.\\d\\d){4}|(-\\d\\d){4})(?!\\d)"],
  ["contact", "(?<![\\d.,])[6-9]\\d{4}\\s?\\d{5}(?![\\d.,]?\\d)"],
  ["contact", "\\b(wa\\.me|api\\.whatsapp\\.com|chat\\.whatsapp\\.com|t\\.me|telegram\\.me|discord\\.gg|signal\\.me|m\\.me|line\\.me|join\\.skype\\.com)/"],
  ["contact", `\\b${APPS}\\b\\s*(id|user(name)?|handle)?\\s*(:|is|=|-)?\\s*@[a-z0-9_.]{4,}`],
  // Ways to be paid outside Mylance: payment links, UPI, bank account numbers, crypto wallets.
  ["payment_details", "\\b(paypal\\.me|revolut\\.me|cash\\.app|venmo\\.com|buymeacoffee\\.com|ko-fi\\.com|wise\\.com/pay)/"],
  ["payment_details", "\\b[a-z0-9._-]{2,}@(upi|ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|apl|ibl|axl)\\b"],
  ["payment_details", "\\b[A-Z]{2}\\d{2}\\s?[A-Z0-9]{4}\\s?\\d{4}\\s?[A-Z0-9]{4}(\\s?[A-Z0-9]{1,4}){0,6}\\b", true],
  ["payment_details", "\\b(0x[a-fA-F0-9]{40}|bc1[a-z0-9]{25,60}|T[1-9A-HJ-NP-Za-km-z]{33})\\b", true],
  // A full card number, except Stripe's well-known test card.
  ["card", "(?<![\\d.])(?!4242)(4\\d{3}|5[1-5]\\d{2}|2[2-7]\\d{2}|6011|65\\d{2})[\\s-]?\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{4}(?!\\d)"],
  // Web addresses made to look like mylance.in.
  ["phishing", "my-?lance[a-z0-9-]+\\.[a-z]{2,}"],
  ["phishing", `mylance\\.${TLD}\\b`],
  ["phishing", `mylance\\.in\\.([a-z0-9-]+\\.)*${TLD}\\b`],
  ["fake_staff", "\\b(i am|i'm|im|we are|this is|here is)\\s+(from\\s+)?(the\\s+)?(official\\s+)?mylance\\s+(support|team|staff|admin|security|billing|payments?|help)\\b"],
  ["fake_staff", "\\b(official|verified|certified|approved)\\s+(by\\s+)?mylance\\b"],
  // Wording only: the message arrives, with a warning under it.
  ["pay_outside", "\\b(pay|paid|payment|send|transfer|settle|work|deal|order|continue)\\b[^.\\n]{0,40}\\b(outside|off)\\b[^.\\n]{0,15}\\b(mylance|platform|site|website|app)\\b"],
  ["pay_outside", "\\b(avoid|skip|save|without|bypass)\\b[^.\\n]{0,20}\\b(mylance|platform|service|site)\\b[^.\\n]{0,12}\\b(fees?|commission)\\b"],
  ["pay_outside", "\\b(pay|send|transfer)\\b[^.\\n]{0,15}\\b(me|us|you|directly|direct|money|deposit|half|advance)\\b[^.\\n]{0,25}\\b(paypal|western union|moneygram|crypto|bitcoin|usdt|upi|gpay|google pay|phonepe|paytm|revolut|wise|cash ?app|zelle|gift ?cards?|bank transfer)\\b"],
  ["pay_outside", "\\b(hors|en dehors)\\s+(de\\s+)?(la\\s+|du\\s+)?(plateforme|mylance|site)\\b"],
  ["move_chat", `\\b(contact|message|text|reach|add|write|ping|call|talk to|chat with)\\s+(me|us)\\b[^.\\n]{0,20}\\b(on|via|by|in|over|through|using)\\s+(my\\s+)?(${APPS}|gmail|e-?mail)\\b`],
  ["move_chat", `\\b(let'?s|can we|we can|shall we|prefer to|better to)\\b[^.\\n]{0,30}\\b(on|via|to|over)\\s+${APPS}\\b`],
  ["code_request", "\\b(send|share|give|tell|forward)\\b[^.\\n]{0,40}\\b(verification code|otp|one[- ]time (code|password)|(6|six)[- ]digit code|login code|security code|recovery codes?|cvv|card (number|details)|mylance password)\\b"],
  ["code_request", "\\b(envoie|envoyez|donne|donnez|partage)\\b[^.\\n]{0,40}\\b(code de (v[ée]rification|s[ée]curit[ée])|code re[çc]u|num[ée]ro de carte)"],
  ["advance_fee", "\\b(registration|security|refundable|activation|processing|verification|onboarding|training)\\s+(fee|deposit|charge)s?\\b"],
  ["advance_fee", "\\b(over-?paid|over-?payment|cashier'?s che(ck|que))\\b"],
];

const COMPILED = PATTERNS.map(([kind, source, exact]) => ({ kind, re: new RegExp(source, exact ? "" : "i") }));
/** Invisible characters are removed first, and look-alike characters (full-width letters, for example) made plain. */
export const plain = (text: string) => text.normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "");

export function scamKinds(text: string): ScamKind[] {
  const t = plain(text);
  return [...new Set(COMPILED.filter((p) => p.re.test(t)).map((p) => p.kind))].sort();
}

const ALWAYS: ScamKind[] = ["payment_details", "card", "phishing", "fake_staff"];
/** Why a chat message may not be sent. Contact details are fine once the two people have a paid order. */
export function messageBlock(text: string, paidTogether: boolean): ScamKind | null {
  const found = scamKinds(text);
  return ALWAYS.find((k) => found.includes(k)) ?? (!paidTogether && found.includes("contact") ? "contact" : null);
}
/** Why a public text (profile, service, project, proposal, review) may not be published. */
export function publicBlock(...texts: string[]): ScamKind | null {
  const found = scamKinds(texts.join("\n"));
  return [...ALWAYS, "contact" as const, "pay_outside" as const].find((k) => found.includes(k)) ?? null;
}

/** Said to the person whose text was refused. */
export const BLOCKED: Partial<Record<ScamKind, string>> = {
  contact: "Email addresses, phone numbers and chat links can be shared once you have a paid order together. Until then, keep the talk here: it protects you both.",
  payment_details: "Payment details can't be shared here. Every payment goes through Mylance, which is what protects your money.",
  card: "This looks like a card number, so it was not sent. Never share your card with anyone: you only enter it on the payment page of your order.",
  phishing: "This web address looks like Mylance but isn't. The only real one is mylance.in.",
  fake_staff: "Only Mylance can speak or vouch for Mylance. Please change that part.",
  pay_outside: "Please remove the part about paying or working outside Mylance. Payments outside the site are not protected.",
};
/** Shown under a received message. */
export const WARNING: Partial<Record<ScamKind, string>> = {
  pay_outside: "Never pay or accept money outside Mylance. If you do, we cannot give it back or help in a dispute.",
  code_request: "Never share a login code, password or card number. Mylance staff will never ask for them.",
  advance_fee: "Nobody has to pay a fee or deposit to get work or to receive money. This is a common scam.",
  move_chat: "Scammers often ask to move to another app. Messages here can be used as proof if something goes wrong.",
};
export function messageWarning(text: string): string | null {
  const found = scamKinds(text);
  for (const k of ["code_request", "pay_outside", "advance_fee", "move_chat"] as const) if (found.includes(k)) return WARNING[k]!;
  return null;
}

/** File types that run a program when opened. Real deliveries of programs go in a .zip. Same list in the database. */
export const RISKY_FILE = /\.(exe|scr|bat|cmd|com|pif|msi|lnk|vbs|vbe|jse|wsf|hta|cpl|reg|ps1|iso|img)$/i;
