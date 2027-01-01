/**
 * The look of every email Mylance sends by itself: the homepage's blue circle, the news, one button,
 * and where to write for help. Same design as the "Mylance is opening soon" campaign.
 * Made of tables with inline styles, because that is all many mail apps understand.
 */
const SITE = "https://mylance.in";
const HELP = "support@mylance.in";
const FONT = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";
const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export interface BrandedEmail {
  /** Small line above the title, such as "Hi Sam,". */
  hello: string;
  title: string;
  body?: string;
  /** Recovery codes, shown in a white box people can copy from. */
  codes?: string[];
  button: string;
  url: string;
  /** Why the person gets this email. */
  note: string;
  noteLink?: { label: string; url: string };
}

/** All text is escaped here, so callers pass plain text. */
export function brandedEmail(e: BrandedEmail) {
  const t = Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === "string" ? escapeHtml(v) : v])) as unknown as BrandedEmail;
  const long = e.title.length > 60;
  const codes = e.codes ? `<table ${TABLE} align="center" bgcolor="#ffffff" style="margin:24px auto 0;background-color:#ffffff;border-radius:18px;"><tr><td align="center" style="padding:18px 30px;font-family:Menlo,Consolas,'Courier New',monospace;font-size:18px;line-height:32px;font-weight:700;color:#141b25;">${e.codes.map(escapeHtml).join("<br>")}</td></tr></table>\n` : "";
  const link = (href: string, label: string) => `<a href="${href}" target="_blank" style="color:#525d70;">${label}</a>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.title}</title></head>
<body style="margin:0;padding:0;background-color:#eef2fb;">
<table ${TABLE} width="100%" bgcolor="#eef2fb" style="background-color:#eef2fb;"><tr><td align="center" style="padding:28px 12px;">
<table ${TABLE} width="100%" bgcolor="#ffffff" style="max-width:600px;background-color:#ffffff;border-radius:28px;">
<tr><td align="center" style="padding:26px 24px 22px;"><a href="${SITE}" target="_blank" style="${FONT}font-size:28px;line-height:32px;color:#141b25;text-decoration:none;">mylance</a></td></tr>
<tr><td style="padding:0 14px;"><table ${TABLE} width="100%" bgcolor="#2a2cff" style="background-color:#2a2cff;border-radius:26px;">
<tr><td style="padding:0;font-size:0;line-height:0;"><img src="${SITE}/email/orbit.jpg" width="572" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:26px 26px 0 0;"></td></tr>
<tr><td align="center" style="padding:14px 22px 46px;">
<p style="margin:0;${FONT}font-size:16px;line-height:24px;font-weight:700;color:#ffffff;">${t.hello}</p>
<h1 style="margin:8px 0 0;${FONT}font-size:${long ? "22px;line-height:30px" : "30px;line-height:37px"};font-weight:700;letter-spacing:-0.3px;color:#ffffff;word-break:break-word;">${t.title}</h1>
${e.body ? `<p style="margin:16px auto 0;max-width:430px;${FONT}font-size:17px;line-height:27px;color:#ffffff;">${t.body}</p>\n` : ""}${codes}<table ${TABLE} align="center" style="margin:28px auto 0;"><tr><td align="center" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:30px;"><a href="${t.url}" target="_blank" style="display:inline-block;padding:16px 30px;${FONT}font-size:16px;line-height:20px;font-weight:700;color:#2a2cff;text-decoration:none;border-radius:30px;">${t.button}</a></td></tr></table>
</td></tr></table></td></tr>
<tr><td align="center" style="padding:36px 30px 40px;"><p style="margin:0;${FONT}font-size:17px;line-height:27px;color:#525d70;">Have a question? Just write to<br><a href="mailto:${HELP}" style="color:#2a2cff;font-weight:700;text-decoration:none;">${HELP}</a></p></td></tr>
</table>
<table ${TABLE} width="100%" style="max-width:600px;"><tr><td align="center" style="padding:26px 20px 8px;">
<p style="margin:0;${FONT}font-size:13px;line-height:21px;color:#525d70;">${t.note}${e.noteLink ? ` ${link(escapeHtml(e.noteLink.url), escapeHtml(e.noteLink.label))}` : ""}</p>
<p style="margin:8px 0 0;${FONT}font-size:13px;line-height:21px;color:#525d70;">${link(SITE, "mylance.in")} &nbsp;&middot;&nbsp; ${link(`${SITE}/legal-notice`, "Legal notice")} &nbsp;&middot;&nbsp; ${link(`${SITE}/privacy`, "Privacy policy")}</p>
</td></tr></table>
</td></tr></table></body></html>
`;
}

export const notificationEmail = (name: string, text: string, url: string, settingsUrl: string) => brandedEmail({
  hello: `Hi ${name || "there"},`, title: text, button: "Open Mylance", url,
  note: "You get this email because something happened on your Mylance account.",
  noteLink: { label: "Turn these emails off", url: settingsUrl },
});

/** Sent when someone sets up two-step login or asks for new codes. */
export const recoveryCodesEmail = (codes: string[], settingsUrl: string) => brandedEmail({
  hello: "Two-step login is on", title: "Your recovery codes", body: "Lost your phone? Log in with your password, then type any one of these codes instead of the code from your app.",
  codes, button: "Open my settings", url: settingsUrl,
  note: "Keep this email private: anyone who has your password and one of these codes can open your account. New codes replace these. If you didn't set this up, change your password now.",
});

export const recoveryUsedEmail = (settingsUrl: string) => brandedEmail({
  hello: "Security message", title: "A recovery code was used on your account", body: "Two-step login is now off and your old codes no longer work. Link your new phone to switch it on again.",
  button: "Link my new phone", url: settingsUrl,
  note: "If this wasn't you, change your password right away and write to us.",
});

/**
 * The emails Supabase sends for accounts. Supabase keeps its own copy: after a change here, run
 * `npx vitest run -u src/lib/server/mail-template.test.ts` and paste supabase/email-templates/ into
 * Supabase > Authentication > Emails. Supabase replaces {{ .ConfirmationURL }} with the person's link.
 */
const LINK = "{{ .ConfirmationURL }}";
export const ACCOUNT_EMAILS = {
  "confirm-sign-up": {
    subject: "Confirm your email for Mylance",
    html: brandedEmail({
      hello: "Welcome to Mylance", title: "Confirm your email", body: "One click and your account is ready.",
      button: "Confirm my email", url: LINK, note: "You get this email because this address was used to sign up on Mylance. If it wasn't you, just ignore it.",
    }),
  },
  "reset-password": {
    subject: "Choose a new Mylance password",
    html: brandedEmail({
      hello: "Forgot your password?", title: "Choose a new one", body: "Use this button to set a new password for your account.",
      button: "Set a new password", url: LINK, note: "You get this email because someone asked for a new password for this address. If it wasn't you, ignore it and your password stays the same.",
    }),
  },
};
