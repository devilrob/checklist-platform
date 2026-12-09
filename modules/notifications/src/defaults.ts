/** The templates a company starts with: plain layout, no company name, logo or address. */
import type { IncidentType, TemplateInput } from './model.js';

const cell = (label: string, value: string) =>
  `<tr><td style="padding:8px 12px;border-top:1px solid #e2e8f0;width:34%;font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;vertical-align:top;">${label}</td>`
  + `<td style="padding:8px 12px;border-top:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${value}</td></tr>`;

const shell = (accent: string, kind: string, title: string, rows: string[], bodyLabel: string, body: string, extra = '') => `<!doctype html>
<html><body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:20px;">
<table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-top:6px solid ${accent};border-radius:8px;">
<tr><td style="padding:18px 20px 6px 20px;"><div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:${accent};">${kind}</div><div style="margin-top:4px;font-size:22px;font-weight:bold;color:#0f172a;">${title}</div></td></tr>
<tr><td style="padding:10px 20px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:6px;">${rows.join('')}</table></td></tr>
<tr><td style="padding:6px 20px 10px 20px;"><div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;">${bodyLabel}</div><div style="margin-top:6px;font-size:14px;line-height:1.6;color:#0f172a;">${body}</div></td></tr>
${extra}
<tr><td style="padding:10px 20px;">{{latest_update}}</td></tr>
<tr><td style="padding:10px 20px;">{{timeline}}</td></tr>
<tr><td style="padding:10px 20px;">{{view_live_status}}</td></tr>
<tr><td style="padding:14px 20px 18px 20px;font-size:12px;color:#64748b;">{{service_desk_contact}}</td></tr>
</table></td></tr></table></body></html>`;

export const DEFAULT_TEMPLATES: Record<IncidentType, TemplateInput> = {
  outage: {
    name: 'Unplanned service outage',
    type: 'outage',
    subject: 'IT Service Notification - {{number}} - {{services}}',
    html: shell('#dc2626', 'Unplanned service outage', '{{services}}', [
      cell('Incident', '{{number}}'), cell('Status', '{{status}}'), cell('Priority', '{{priority}}'), cell('Started', '{{started_at}}'), cell('Users impacted', '{{users}}'),
    ], 'What is happening', '{{description}}', '<tr><td style="padding:6px 20px;"><div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;">Workaround</div><div style="margin-top:6px;font-size:14px;color:#0f172a;">{{workaround}}</div></td></tr>'),
  },
  maintenance: {
    name: 'Planned maintenance',
    type: 'maintenance',
    subject: 'IT Service Notification - Planned maintenance {{number}} - {{services}}',
    html: shell('#2563eb', 'Planned maintenance', '{{services}}', [
      cell('Reference', '{{number}}'), cell('Status', '{{status}}'), cell('Window', '{{maintenance_window}}'), cell('Users impacted', '{{users}}'),
    ], 'Planned work', '{{description}}'),
  },
  general: {
    name: 'General IT notification',
    type: 'general',
    subject: 'IT Service Notification - {{title}}',
    html: shell('#475569', 'IT notification', '{{title}}', [cell('Reference', '{{number}}')], 'Message', '{{body}}'),
  },
  dlp: {
    name: 'DLP policy notification',
    type: 'dlp',
    subject: 'DLP Security Notification - {{sender_email}}',
    html: shell('#b45309', 'Security notification', 'A message was held by the data loss prevention policy', [
      cell('Reference', '{{number}}'), cell('Sender', '{{sender_email}}'), cell('Subject', '{{email_subject}}'), cell('Detected', '{{detected_data}}'), cell('Send it securely with', '{{secure_method}}'),
    ], 'Details', '{{details}}'),
  },
};
