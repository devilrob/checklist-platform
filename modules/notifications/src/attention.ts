/** What a notice needs somebody to look at, decided from its state, its last email and the clock. */
import { type Attention, FINISHED, type IncidentType, isLive, type MailState, QUIET_HOURS } from './model.js';

const HOUR = 3_600_000;
/** After this long in `sending`, the worker that took it stopped: it may or may not have left. */
const STUCK_MS = 10 * 60_000;

export interface LastEmail {
  status: MailState['status'];
  rejected: string[];
  attemptedAt: Date | null;
}

export function mailAttention(email: LastEmail | undefined, now: number): Attention | null {
  if (!email) return null;
  if (email.status === 'failed') return 'mail_failed';
  if (email.status === 'not_configured') return 'mail_off';
  if (email.status === 'sending' && email.attemptedAt && now - email.attemptedAt.getTime() > STUCK_MS) return 'mail_stuck';
  return email.status === 'sent' && email.rejected.length > 0 ? 'mail_rejected' : null;
}

/** Text brought from the earlier version is not a moment, so nothing is concluded from it. */
const past = (value: string | undefined, now: number) => Boolean(value && /Z$/.test(value) && Date.parse(value) < now);

export function attentionOf(
  notice: { type: IncidentType; status: string; fields: Record<string, string>; lastNews: Date; waiting: boolean }, email: LastEmail | undefined, now = Date.now(),
): Attention[] {
  const found: Attention[] = [];
  const mail = mailAttention(email, now);
  if (mail) found.push(mail);
  if (!isLive(notice.type) || FINISHED[notice.type].includes(notice.status)) return found;
  if (notice.type === 'maintenance') {
    // Whoever said it is delayed already knows that the time has passed.
    if (notice.status === 'delayed') return found;
    if (past(notice.fields.ends_at, now)) found.push('should_end');
    else if (notice.status === 'scheduled' && past(notice.fields.starts_at, now)) found.push('should_start');
  } else if (!notice.waiting && now - notice.lastNews.getTime() > QUIET_HOURS * HOUR) found.push('quiet');
  return found;
}
