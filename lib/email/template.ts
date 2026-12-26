/**
 * One layout for every email the app sends (verification codes, password resets, receipts).
 * Table-based HTML with inline styles so it renders the same in Gmail, Outlook and phone mail apps.
 * Every value from users or providers is escaped before it goes into the HTML.
 */

export type EmailDetail = [label: string, value: string];

export type EmailContent = {
  subject: string;
  /** Short line shown next to the subject in many inboxes. */
  preheader: string;
  greeting: string;
  paragraphs: string[];
  /** A highlighted block, such as a verification code or meter token. */
  code?: { label: string; value: string; hint?: string };
  details?: EmailDetail[];
  /** A button linking to a page, such as a support ticket. The URL is also written in the plain-text part. */
  action?: { label: string; url: string };
  /** Small grey text at the bottom of the body, for security notes and expiry. */
  note?: string;
};

const BRAND = "#123F78";
const MUTED = "#68747E";
const BORDER = "#E5E7EB";
const SOFT = "#E8F8FA";

/** Absolute URL of the logo used in every email. Email apps need a public PNG, not SVG. */
export function emailLogoUrl(): string {
  return `${(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "")}/icon-192.png`;
}

export function renderEmail(c: EmailContent, opts: { logoUrl?: string } = {}): { subject: string; html: string; text: string } {
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F6F8;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.preheader)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4F6F8;padding:24px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:${BRAND};">
      <tr><td style="padding:20px 32px;background:${BRAND};">
        <table role="presentation" cellspacing="0" cellpadding="0"><tr>
          ${opts.logoUrl ? `<td style="padding-right:12px;vertical-align:middle;"><span style="display:inline-block;padding:6px;background:#FFFFFF;border-radius:10px;line-height:0;"><img src="${esc(opts.logoUrl)}" width="32" height="32" alt="SC Data" style="display:block;border:0;width:32px;height:32px;"></span></td>` : ""}
          <td style="vertical-align:middle;"><span style="font-size:18px;font-weight:700;letter-spacing:0.5px;color:#FFFFFF;">SC Data</span></td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:32px;">
        <p style="margin:0 0 16px;font-size:16px;line-height:24px;">${esc(c.greeting)}</p>
        ${c.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:23px;color:${BRAND};">${esc(p)}</p>`).join("\n        ")}
        ${c.code ? codeBlock(c.code) : ""}
        ${c.details && c.details.length ? detailsTable(c.details) : ""}
        ${c.action ? actionButton(c.action) : ""}
        ${c.note ? `<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:${MUTED};">${esc(c.note)}</p>` : ""}
      </td></tr>
      <tr><td style="padding:20px 32px;border-top:1px solid ${BORDER};background:#FAFBFC;">
        <p style="margin:0;font-size:12px;line-height:18px;color:${MUTED};">
          SC Data · Airtime, data and bill payments<br>
          This is an automated message. Please don't reply to it.
        </p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    c.greeting,
    "",
    ...c.paragraphs,
    "",
    ...(c.code ? [`${c.code.label}: ${c.code.value}`, ...(c.code.hint ? [c.code.hint] : []), ""] : []),
    ...(c.details ?? []).map(([k, v]) => `${k}: ${v}`),
    ...(c.details?.length ? [""] : []),
    ...(c.action ? [`${c.action.label}: ${c.action.url}`, ""] : []),
    ...(c.note ? [c.note, ""] : []),
    "— SC Data",
    "This is an automated message. Please don't reply to it.",
  ].join("\n");

  return { subject: c.subject, html, text };
}

function codeBlock(code: { label: string; value: string; hint?: string }): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:8px 0 8px;">
          <tr><td align="center" style="padding:20px;background:${SOFT};border-radius:12px;">
            <p style="margin:0 0 8px;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${MUTED};">${esc(code.label)}</p>
            <p style="margin:0;font-size:28px;line-height:34px;font-weight:700;letter-spacing:4px;color:${BRAND};font-family:'Courier New',Courier,monospace;word-break:break-all;">${esc(code.value)}</p>
            ${code.hint ? `<p style="margin:8px 0 0;font-size:12px;line-height:18px;color:${MUTED};">${esc(code.hint)}</p>` : ""}
          </td></tr>
        </table>`;
}

function actionButton(action: { label: string; url: string }): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0 0;">
          <tr><td style="border-radius:999px;background:${BRAND};">
            <a href="${esc(action.url)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;">${esc(action.label)}</a>
          </td></tr>
        </table>`;
}

function detailsTable(details: EmailDetail[]): string {
  const rows = details
    .map(
      ([k, v]) => `<tr>
            <td style="padding:10px 0;border-bottom:1px solid ${BORDER};font-size:14px;color:${MUTED};">${esc(k)}</td>
            <td align="right" style="padding:10px 0;border-bottom:1px solid ${BORDER};font-size:14px;font-weight:600;color:${BRAND};">${esc(v)}</td>
          </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0 0;border-top:1px solid ${BORDER};">${rows}</table>`;
}

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}
