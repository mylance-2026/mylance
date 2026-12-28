import nodemailer from "nodemailer";
import { OWNER } from "@/lib/site";
import { notificationEmail } from "@/lib/server/mail-template";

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

/** A branded email about one piece of news, with one button. The link must be on mylance.in. */
export async function sendNotificationEmail(to: string, name: string, text: string, url: string, settingsUrl: string) {
  await smtp().sendMail({
    from: '"Mylance" <noreply@mylance.in>',
    replyTo: OWNER.email,
    to,
    subject: text.length > 90 ? text.slice(0, 87) + "…" : text,
    text: `Hi ${name || "there"},\n\n${text}\n\nOpen Mylance: ${url}\n\nTurn these emails off in your settings: ${settingsUrl}\n\nHave a question? Just write to ${OWNER.email}`,
    html: notificationEmail(name, text, url, settingsUrl),
  });
}
