/** The templates a company starts with. The logo and the name of the company are put in when they are sent, never written here. */
import type { IncidentType, TemplateInput } from './model.js';

const LABEL = 'font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;';
const fact = (label: string, value: string) =>
  `<tr><td style="padding:8px 12px;border-top:1px solid #e2e8f0;width:34%;${LABEL}vertical-align:top;">${label}</td>`
  + `<td style="padding:8px 12px;border-top:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${value}</td></tr>`;
const facts = (...rows: string[]) => `<tr><td style="padding:8px 20px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:6px;">${rows.join('')}</table></td></tr>`;
const part = (label: string, value: string) => `<tr><td style="padding:8px 20px;"><div style="${LABEL}">${label}</div><div style="margin-top:6px;font-size:14px;line-height:1.6;color:#0f172a;">${value}</div></td></tr>`;
const alone = (value: string) => `<tr><td style="padding:8px 20px;font-size:14px;line-height:1.6;color:#0f172a;">${value}</td></tr>`;

/** Each part is a row of its own: one whose data was left empty is taken out whole when the email is written. */
const page = (accent: string, kind: string, title: string, parts: string[], reference = '') => `<!doctype html>
<html><body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:20px;">
<table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-top:6px solid ${accent};border-radius:8px;">
<tr><td style="padding:18px 20px 8px;"><div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:${accent};">${kind}</div><div style="margin-top:4px;font-size:22px;font-weight:bold;color:#0f172a;">${title}</div></td></tr>
${parts.join('\n')}
<tr><td style="padding:12px 20px 0;font-size:13px;line-height:1.6;color:#334155;">{{service_desk_contact}}</td></tr>
<tr><td style="padding:12px 20px 18px;font-size:12px;color:#64748b;">{{organization}}${reference}</td></tr>
</table></td></tr></table></body></html>`;

export const DEFAULT_TEMPLATES: Record<IncidentType, TemplateInput> = {
  outage: {
    name: 'Unplanned service outage',
    type: 'outage',
    subject: 'IT Service Notification - {{number}} - {{services}}',
    html: page('#dc2626', 'Unplanned service outage', '{{services}}', [
      alone('{{latest_update}}'),
      facts(fact('Status', '{{status}}'), fact('Who is affected', '{{users}}'), fact('Started', '{{started_at}}'), fact('Priority', '{{priority}}'), fact('Incident', '{{number}}')),
      part('About this outage', '{{description}}'),
      part('What to do meanwhile', '{{workaround}}'),
      alone('{{timeline}}'),
      alone('{{view_live_status}}'),
    ]),
  },
  maintenance: {
    name: 'Planned maintenance',
    type: 'maintenance',
    subject: 'IT Service Notification - Planned maintenance {{number}} - {{services}}',
    html: page('#2563eb', 'Planned maintenance', '{{services}}', [
      alone('{{latest_update}}'),
      facts(fact('When', '{{maintenance_window}}'), fact('Status', '{{status}}'), fact('Who is affected', '{{users}}'), fact('Reference', '{{number}}')),
      part('About this work', '{{description}}'),
      alone('{{timeline}}'),
      alone('{{view_live_status}}'),
    ]),
  },
  general: {
    name: 'General IT notification',
    type: 'general',
    subject: 'IT Service Notification - {{title}}',
    html: page('#475569', 'IT notification', '{{title}}', [alone('{{body}}')], ' &middot; {{number}}'),
  },
  dlp: {
    name: 'DLP policy notification',
    type: 'dlp',
    subject: 'DLP Security Notification - {{number}} - {{sender_email}}',
    html: page('#b45309', 'Data loss prevention', 'An email was held because it carries sensitive data', [
      alone('The email from <strong>{{sender_email}}</strong> with the subject <strong>&ldquo;{{email_subject}}&rdquo;</strong> did not reach the people it was written to.'),
      facts(fact('Found in it', '{{detected_data}}'), fact('Send it with', '{{secure_method}}'), fact('Reference', '{{number}}')),
      part('What the sender has to do', '<ul style="margin:0;padding-left:20px;"><li>Look at what the email says and at its attachments.</li><li>Take out the sensitive data if it is not needed.</li><li>If it is needed, send it in the secure way the company has, never by ordinary email.</li></ul>'),
      part('Details', '{{details}}'),
    ]),
  },
};
