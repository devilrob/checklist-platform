import { ACTION_SECONDARY, api, Button, Confirm, Field, Icon, Notice, Pill, TextArea, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FINISHED, type IncidentDetail, isLive, SPECS, STATUSES, statusRefusal } from '../model.js';
import { htmlToText } from '../render.js';
import { addresses, Badge, badAddresses, BadAddresses, KIND_ICON, Problem, Standing, useConfig, when } from './common.js';
import { draftFrom, keepDraft } from './draft.js';

export const useNotice = (id: string) => useQuery({ queryKey: ['notifications', 'detail', id], queryFn: () => api<IncidentDetail>('GET', `/api/notifications/incidents/${id}`), refetchInterval: 10_000 });

const BOX = 'space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900';
const Box = ({ title, children }: { title: string; children: ReactNode }) => <section aria-label={title} className={BOX}><h3 className="font-semibold">{title}</h3>{children}</section>;

/** What asks for a look, and what to do about it. */
export function Attentions({ item }: { item: Pick<IncidentDetail, 'attention'> }) {
  const { t } = useTranslation();
  return <>{item.attention.map((what) => <Notice key={what} tone="error"><strong>{t(`notifications.attention.${what}`)}</strong> {t(`notifications.advice.${what}`)}</Notice>)}</>;
}

export function Facts({ item }: { item: IncidentDetail }) {
  const { t, i18n } = useTranslation();
  const zone = useConfig().data?.zone;
  const facts = SPECS[item.type].filter((spec) => item.fields[spec.key]).map((spec) => {
    const value = item.fields[spec.key]!;
    return [t(`notifications.fields.${spec.key}`), spec.kind === 'when' ? when(value, i18n.language, zone, true) : spec.kind === 'html' ? htmlToText(value) : value];
  });
  const people = ([['to', item.to], ['cc', item.cc], ['bcc', item.bcc]] as const).filter(([, list]) => list.length).map(([key, list]) => [t(`notifications.fields.${key}`), list.join(', ')]);
  return (
    <dl className="space-y-2 text-sm">
      {[...facts, ...people].map(([name, value]) => <div key={name}><dt className="opacity-80">{name}</dt><dd className="break-words whitespace-pre-wrap">{value}</dd></div>)}
    </dl>
  );
}

/** What was said, the last first. */
export function Timeline({ item }: { item: IncidentDetail }) {
  const { t, i18n } = useTranslation();
  const zone = useConfig().data?.zone;
  return (
    <ol className="space-y-3 text-sm">
      {[...item.updates].reverse().map((update) => (
        <li key={update.id} className={`border-l-4 pl-3 ${update.visibility === 'internal' ? 'border-amber-500' : 'border-blue-600'}`}>
          <p className="flex flex-wrap items-center gap-2">
            <span className="opacity-80">{when(update.at, i18n.language, zone)} · {update.author}</span>
            {update.visibility === 'internal' && <Badge state="internal" label={t('notifications.onlyIt')} />}
            {update.status && update.kind === 'status' && <Badge state={update.status} label={t(`notifications.status_.${update.status}`, { defaultValue: update.status })} />}
          </p>
          <p className="break-words whitespace-pre-wrap">{update.kind === 'initial' && item.type === 'dlp' ? htmlToText(update.text) : update.text}</p>
        </li>
      ))}
    </ol>
  );
}

export function Emails({ item }: { item: IncidentDetail }) {
  const { t, i18n } = useTranslation();
  const zone = useConfig().data?.zone;
  if (!item.emails.length) return <p className="text-sm">{t('notifications.noEmails')}</p>;
  return (
    <ul className="space-y-3 text-sm">
      {item.emails.map((mail) => (
        <li key={mail.id} className="space-y-0.5">
          <p className="flex flex-wrap items-center gap-2"><Badge state={mail.status} label={t(`notifications.emailState.${mail.status}`)} /><span>{t(`notifications.emailKind.${mail.kind}`)}</span></p>
          <p className="break-words opacity-80">{when(mail.sentAt ?? mail.dueAt, i18n.language, zone)} · {mail.to.join(', ')}</p>
          {mail.error && <p className="break-words text-red-700 dark:text-red-300">{mail.error}</p>}
          {mail.rejected.length > 0 && <p className="break-words text-amber-800 dark:text-amber-300">{t('notifications.rejected', { to: mail.rejected.join(', ') })}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Tells people how it is now, in the order it is thought: how it is, what to say, who hears it. */
function Tell({ item, refresh }: { item: IncidentDetail; refresh: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const live = isLive(item.type);
  const finished = FINISHED[item.type].includes(item.status);
  const [text, setText] = useState('');
  const [note, setNote] = useState(!live);
  const [status, setStatus] = useState('');
  const [reopen, setReopen] = useState(false);
  const [email, setEmail] = useState(true);
  const count = item.to.length + item.cc.length + item.bcc.length;
  const label = (entry: string) => t(`notifications.status_.${entry}`, { defaultValue: entry });
  // Only what can be chosen from here; a finished notice is opened again on purpose.
  const next = STATUSES[item.type].filter((entry) => (reopen ? !FINISHED[item.type].includes(entry) : entry !== item.status && statusRefusal(item.type, item.status, entry, false) === null));
  const post = useMutation({
    mutationFn: () => api('POST', `/api/notifications/incidents/${item.id}/updates`, { text, visibility: note ? 'internal' : 'public', ...(!note && { ...(status && { status }), email, reopen }) }),
    onSuccess: () => { setText(''); setStatus(''); setReopen(false); toast('success', t(note ? 'notifications.noteSaved' : 'notifications.published')); refresh(); },
  });
  const needsStatus = !note && finished && !status;
  return (
    <form className={BOX} aria-label={t('notifications.tell')} onSubmit={(event) => { event.preventDefault(); post.mutate(); }}>
      <h3 className="font-semibold">{t('notifications.tell')}</h3>
      {live && (
        <div role="group" aria-label={t('notifications.whoSees')} className="flex flex-wrap gap-2">
          <Pill pressed={!note} onClick={() => setNote(false)}>{t('notifications.everyone')}</Pill>
          <Pill pressed={note} onClick={() => setNote(true)}>{t('notifications.onlyIt')}</Pill>
        </div>
      )}
      {!note && finished && !reopen && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">{t('notifications.isFinished')}</p>
          <Button variant="secondary" onClick={() => { setReopen(true); setStatus(STATUSES[item.type].find((entry) => !FINISHED[item.type].includes(entry) && entry !== 'scheduled')!); }}>{t('notifications.openAgain')}</Button>
        </div>
      )}
      {!note && next.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t('notifications.howNow')}</legend>
          <div className="flex flex-wrap gap-2">
            {!finished && <Pill pressed={!status} onClick={() => setStatus('')}>{t('notifications.still', { status: label(item.status) })}</Pill>}
            {next.map((entry) => <Pill key={entry} pressed={status === entry} onClick={() => setStatus(entry)}>{label(entry)}</Pill>)}
          </div>
        </fieldset>
      )}
      <TextArea label={t(note ? 'notifications.noteText' : 'notifications.updateText')} rows={3} maxLength={4000} value={text} onChange={(event) => setText(event.target.value)} />
      {!note && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={email} onChange={(event) => setEmail(event.target.checked)} />{t('notifications.emailIt', { count })}</label>}
      <p className="text-sm opacity-80">{t(note ? 'notifications.noteHelp' : 'notifications.publicHelp')}</p>
      <Problem error={post.error} />
      <Button type="submit" busy={post.isPending} disabled={!text.trim() || needsStatus}>{t(note ? 'notifications.saveNote' : email ? 'notifications.publishAndEmail' : 'notifications.publish')}</Button>
    </form>
  );
}

function PublicLink({ item, canSend, refresh }: { item: IncidentDetail; canSend: boolean; refresh: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const link = useMutation({ mutationFn: (renew: boolean) => api(renew ? 'POST' : 'DELETE', `/api/notifications/incidents/${item.id}/link`), onSuccess: refresh });
  const copy = () => void navigator.clipboard.writeText(item.link!).then(() => toast('success', t('notifications.copied')), () => toast('error', t('notifications.notCopied')));
  return (
    <Box title={t('notifications.publicLink')}>
      <p className="text-sm opacity-80">{item.link ? t('notifications.linkHelp') : t(item.linkRevoked ? 'notifications.linkRevoked' : 'notifications.noLink')}</p>
      {item.link && <p className="text-sm"><a className="break-all underline" href={item.link} target="_blank" rel="noreferrer">{item.link}</a></p>}
      <div className="flex flex-wrap gap-2">
        {item.link && <Button variant="secondary" onClick={copy}>{t('notifications.copyLink')}</Button>}
        {canSend && item.link && <Confirm trigger={t('notifications.revokeLink')} title={t('notifications.confirmRevoke')} confirm={t('notifications.revokeLink')} cancel={t('notifications.cancel')} onConfirm={() => link.mutate(false)} />}
        {canSend && !item.link && <Button variant="secondary" busy={link.isPending} onClick={() => link.mutate(true)}>{t('notifications.renewLink')}</Button>}
      </div>
      <Problem error={link.error} />
    </Box>
  );
}

function EmailBox({ item, canSend, refresh }: { item: IncidentDetail; canSend: boolean; refresh: () => void }) {
  const { t } = useTranslation();
  const [to, setTo] = useState('');
  const list = addresses(to);
  const resend = useMutation({ mutationFn: () => api('POST', `/api/notifications/incidents/${item.id}/resend`, { to: list.length ? list : undefined }), onSuccess: () => { setTo(''); refresh(); } });
  return (
    <Box title={t('notifications.emails')}>
      <Emails item={item} />
      {canSend && !item.archived && !item.scheduledFor && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">{t('notifications.resend')}</summary>
          <div className="space-y-3 pt-3">
            <Field label={t('notifications.resendTo')} hint={t('notifications.resendHint')} value={to} onChange={(event) => setTo(event.target.value)} />
            <BadAddresses values={[to]} />
            <Confirm trigger={t('notifications.resendNow')} title={t('notifications.confirmResend', { to: (list.length ? list : [...item.to, ...item.cc, ...item.bcc]).join(', ') })} confirm={t('notifications.resendNow')} cancel={t('notifications.cancel')} main busy={resend.isPending} disabled={badAddresses(to).length > 0} onConfirm={() => resend.mutate()} />
            <Problem error={resend.error} />
          </div>
        </details>
      )}
    </Box>
  );
}

function More({ item, me, canSend, refresh }: { item: IncidentDetail; me: { id: string }; canSend: boolean; refresh: () => void }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const zone = useConfig().data?.zone;
  const [reason, setReason] = useState('');
  const archive = useMutation({ mutationFn: () => api('POST', '/api/notifications/incidents/archive', { ids: [item.id], reason }), onSuccess: refresh });
  const restore = useMutation({ mutationFn: () => api('POST', '/api/notifications/incidents/restore', { ids: [item.id] }), onSuccess: refresh });
  return (
    <Box title={t('notifications.more')}>
      {canSend && <button type="button" className={ACTION_SECONDARY} onClick={() => { keepDraft(me.id, draftFrom(item)); void navigate({ to: '/notifications/new' }); }}>{t('notifications.writeAlike')}</button>}
      {canSend && item.archived && <Button variant="secondary" busy={restore.isPending} onClick={() => restore.mutate()}>{t('notifications.restore')}</Button>}
      {canSend && !item.archived && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">{t('notifications.archive')}</summary>
          <form className="space-y-3 pt-3" onSubmit={(event) => { event.preventDefault(); archive.mutate(); }}>
            <p className="text-sm opacity-80">{t('notifications.archiveHelp')}</p>
            <Field label={t('notifications.reason')} required maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
            <Button type="submit" variant="secondary" busy={archive.isPending} disabled={!reason.trim()}>{t('notifications.archiveIt')}</Button>
          </form>
        </details>
      )}
      <Problem error={archive.error ?? restore.error} />
      <details>
        <summary className="cursor-pointer text-sm font-medium">{t('notifications.auditTitle')}</summary>
        <ol className="space-y-1 pt-3 text-sm">
          {item.audit.map((entry, at) => (
            <li key={`${entry.at}-${at}`}>
              <span className="opacity-80">{when(entry.at, i18n.language, zone)}</span> · {entry.actor} · {t(`notifications.auditAction.${entry.action.replace('notifications.', '')}`, { defaultValue: entry.action })}
              {typeof entry.detail.reason === 'string' && <span className="opacity-80"> — {entry.detail.reason}</span>}
            </li>
          ))}
          {item.audit.length === 0 && <li>{t('notifications.auditEmpty')}</li>}
        </ol>
      </details>
    </Box>
  );
}

/** A notice and all that can be done with it: the work on the left, what it is on the right. */
export function NoticeWork({ id, me }: { id: string; me: { id: string; permissions: string[] } }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const zone = useConfig().data?.zone;
  const notice = useNotice(id);
  const canSend = me.permissions.includes('notifications.send');
  const refresh = () => void queries.invalidateQueries({ queryKey: ['notifications'] });
  const stop = useMutation({ mutationFn: () => api('POST', '/api/notifications/incidents/archive', { ids: [id], reason: t('notifications.stoppedReason') }), onSuccess: refresh });
  const item = notice.data;
  if (!item) return <Problem error={notice.error} />;
  return (
    <section aria-label={item.title} className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-4">
        <div className={BOX}>
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800"><Icon name={KIND_ICON[item.type]} className="h-7 w-7" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold break-words">{item.title}</h2>
              <p className="text-sm opacity-80">{t(`notifications.types.${item.type}`)} · {item.number} · {t('notifications.by', { who: item.createdByName, at: when(item.at, i18n.language, zone) })}</p>
            </div>
            <Standing item={item} />
          </div>
          {item.archived && <Notice tone="info">{t('notifications.archivedWhy', { reason: item.archiveReason })}</Notice>}
          {item.imported && <p className="text-sm opacity-80">{t('notifications.importedNote')}</p>}
          <Attentions item={item} />
          {item.scheduledFor && (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm">{t('notifications.scheduledFor', { when: when(item.scheduledFor, i18n.language, zone, true) })}</p>
              {canSend && <Confirm trigger={t('notifications.stop')} title={t('notifications.confirmStop')} confirm={t('notifications.stop')} cancel={t('notifications.cancel')} busy={stop.isPending} onConfirm={() => stop.mutate()} />}
            </div>
          )}
          <Problem error={stop.error} />
        </div>
        {canSend && !item.archived && !item.scheduledFor && <Tell item={item} refresh={refresh} />}
        <Box title={t('notifications.timeline')}><Timeline item={item} /></Box>
      </div>
      <div className="min-w-0 space-y-4">
        {isLive(item.type) && <PublicLink item={item} canSend={canSend && !item.archived} refresh={refresh} />}
        <EmailBox item={item} canSend={canSend} refresh={refresh} />
        <Box title={t('notifications.content')}><Facts item={item} /></Box>
        <More item={item} me={me} canSend={canSend} refresh={refresh} />
      </div>
    </section>
  );
}
