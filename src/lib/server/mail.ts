import nodemailer from "nodemailer";
import { OWNER } from "@/lib/site";
import { recoveryCodesEmail, recoveryUsedEmail } from "./mail-template";
import { SITE_URL } from "./public-data";

/**
 * Sends email from noreply@mylance.in through Hostinger's SMTP server.
 * The password comes from SMTP_PASSWORD on the host; without it, nothing is sent.
 */
export const mailConfigured = () => Boolean(process.env.SMTP_PASSWORD);

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
function smtp() {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: { user: process.env.SMTP_USER || "noreply@mylance.in", pass: process.env.SMTP_PASSWORD },
    // Our emails are plain text and HTML made here: never let one attach a file of the server or fetch an address.
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return transport;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A short branded email with one button. Text is escaped; the link must be on mylance.in. */
export async function sendNotificationEmail(to: string, name: string, text: string, url: string, settingsUrl: string) {
  const html = `<!doctype html><html><body style="margin:0;background:#0b1220;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b1220;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#111a2e;border:1px solid #25324a;border-radius:20px;padding:32px">
<tr><td style="color:#93c5fd;font-weight:bold;letter-spacing:3px;font-size:13px">MYLANCE</td></tr>
<tr><td style="padding-top:20px;color:#f8fafc;font-size:16px">Hi ${esc(name || "there")},</td></tr>
<tr><td style="padding-top:12px;color:#cbd5e1;font-size:16px;line-height:24px">${esc(text)}</td></tr>
<tr><td style="padding-top:24px"><a href="${esc(url)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Open Mylance</a></td></tr>
<tr><td style="padding-top:28px;color:#64748b;font-size:12px;line-height:18px">You get this email because of activity on your Mylance account. You can turn these emails off in <a href="${esc(settingsUrl)}" style="color:#93c5fd">your settings</a>.</td></tr>
</table></td></tr></table></body></html>`;
  await smtp().sendMail({
    from: '"Mylance" <noreply@mylance.in>',
    replyTo: OWNER.email,
    to,
    subject: text.length > 90 ? text.slice(0, 87) + "…" : text,
    text: `Hi ${name || "there"},\n\n${text}\n\nOpen Mylance: ${url}\n\nTurn these emails off in your settings: ${settingsUrl}`,
    html,
  });
}

const SETTINGS = `${SITE_URL}/dashboard/settings`;
const send = (to: string, subject: string, text: string, html: string) =>
  smtp().sendMail({ from: '"Mylance" <noreply@mylance.in>', replyTo: OWNER.email, to, subject, text, html });

/** Security emails: always sent, whatever the person chose for notifications. */
export const sendRecoveryCodes = (to: string, codes: string[]) => send(to, "Your Mylance recovery codes",
  `Two-step login is on.\n\nLost your phone? Log in with your password, then type any one of these codes instead of the code from your app:\n\n${codes.join("\n")}\n\nKeep this email private. New codes replace these. If you didn't set this up, change your password now.\n\n${SETTINGS}`,
  recoveryCodesEmail(codes, SETTINGS));

export const sendRecoveryUsed = (to: string) => send(to, "A recovery code was used on your Mylance account",
  `A recovery code was used on your account. Two-step login is now off and your old codes no longer work.\n\nLink your new phone: ${SETTINGS}?two-step=setup\n\nIf this wasn't you, change your password right away and write to us.`,
  recoveryUsedEmail(`${SETTINGS}?two-step=setup`));
