import { api, Button, Card, Confirm, Field, Notice, Page, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FINISHED, type IncidentDetail, isLive, STATUSES } from '../model.js';
import { addresses, Badge, Problem, Tabs, when } from './common.js';

export function DetailPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const queries = useQueryClient();
  const canSend = permissions.includes('notifications.send');
  const incident = useQuery({ queryKey: ['notifications', 'detail', id], queryFn: () => api<IncidentDetail>('GET', `/api/notifications/incidents/${id}`), refetchInterval: 10_000 });
  const refresh = () => void queries.invalidateQueries({ queryKey: ['notifications'] });
  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'internal'>('public');
  const [status, setStatus] = useState('');
  const [email, setEmail] = useState(true);
  const [reopen, setReopen] = useState(false);
  const [reason, setReason] = useState('');
  const [resendTo, setResendTo] = useState('');
  const post = useMutation({
    mutationFn: () => api('POST', `/api/notifications/incidents/${id}/updates`, { text, visibility: kindVisibility, status: kindVisibility === 'public' && status ? status : undefined, email, reopen }),
    onSuccess: () => { setText(''); setStatus(''); setReopen(false); refresh(); },
  });
  const resend = useMutation({ mutationFn: () => api('POST', `/api/notifications/incidents/${id}/resend`, { to: addresses(resendTo).length ? addresses(resendTo) : undefined }), onSuccess: () => { setResendTo(''); refresh(); } });
  const link = useMutation({ mutationFn: (renew: boolean) => api(renew ? 'POST' : 'DELETE', `/api/notifications/incidents/${id}/link`), onSuccess: refresh });
  const archive = useMutation({ mutationFn: () => api('POST', '/api/notifications/incidents/archive', { ids: [id], reason }), onSuccess: refresh });
  const restore = useMutation({ mutationFn: () => api('POST', '/api/notifications/incidents/restore', { ids: [id] }), onSuccess: refresh });
  const item = incident.data;
  // Single messages have no public updates: the option is not offered, so it must not be what is sent.
  const kindVisibility = item && !isLive(item.type) ? 'internal' : visibility;
  const finished = item ? FINISHED[item.type].includes(item.status) : false;
  const label = (key: string) => t(`notifications.fields.${key}`);
  return (
    <Page title={item ? `${item.number} · ${t(`notifications.types.${item.type}`)}` : t('notifications.title')}>
      <Tabs permissions={permissions} current="/notifications" />
      <Link to="/notifications" className="underline">{t('notifications.back')}</Link>
      <Problem error={incident.error} />
      {item && (
        <>
          <p className="flex flex-wrap items-center gap-3">
            <Badge state={item.status} label={t(`notifications.status_.${item.status}`, { defaultValue: item.status })} />
            {item.archived && <span>{t('notifications.archivedWhy', { reason: item.archiveReason })}</span>}
            {item.imported && <span className="opacity-70">{t('notifications.importedNote')}</span>}
          </p>
          <Card title={t('notifications.content')}>
            <dl className="grid gap-2 sm:grid-cols-[12rem_1fr]">
              {Object.entries(item.fields).map(([key, value]) => (
                <div key={key} className="contents"><dt className="font-medium">{label(key)}</dt><dd className="whitespace-pre-wrap">{/^\d{4}-\d\d-\d\dT.*Z$/.test(value) ? when(value, i18n.language) : value}</dd></div>
              ))}
              <dt className="font-medium">{t('notifications.toLabel')}</dt><dd>{item.to.join(', ') || '—'}{item.cc.length > 0 && ` · Cc ${item.cc.join(', ')}`}</dd>
            </dl>
          </Card>
          {isLive(item.type) && (
            <Card title={t('notifications.publicLink')}>
              {item.link ? <p><a className="underline break-all" href={item.link}>{item.link}</a></p> : <p>{item.linkRevoked ? t('notifications.linkRevoked') : t('notifications.noLink')}</p>}
              {canSend && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => link.mutate(true)}>{t('notifications.renewLink')}</Button>
                  {item.link && <Confirm trigger={t('notifications.revokeLink')} title={t('notifications.confirmRevoke')} confirm={t('notifications.revokeLink')} cancel={t('notifications.cancel')} onConfirm={() => link.mutate(false)} />}
                </div>
              )}
              <Problem error={link.error} />
            </Card>
          )}
          <Card title={t('notifications.timeline')}>
            <ol className="space-y-3">
              {item.updates.map((update) => (
                <li key={update.id} className="border-l-4 border-slate-300 pl-3 dark:border-slate-700">
                  <p className="text-sm opacity-80">
                    {when(update.at, i18n.language)} · {update.author} · {update.visibility === 'internal' ? t('notifications.internal') : t('notifications.public')}
                    {update.status && update.kind === 'status' && ` · ${t(`notifications.status_.${update.status}`, { defaultValue: update.status })}`}
                  </p>
                  <p className="whitespace-pre-wrap">{update.text}</p>
                </li>
              ))}
            </ol>
          </Card>
          {canSend && !item.archived && (
            <Card title={t('notifications.addUpdate')}>
              <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); post.mutate(); }}>
                <TextArea label={t('notifications.updateText')} rows={3} required value={text} onChange={(event) => setText(event.target.value)} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select label={t('notifications.visibility')} value={kindVisibility} onChange={(event) => setVisibility(event.target.value as 'public' | 'internal')}>
                    {isLive(item.type) && <option value="public">{t('notifications.public')}</option>}
                    <option value="internal">{t('notifications.internal')}</option>
                  </Select>
                  {kindVisibility === 'public' && (
                    <Select label={t('notifications.changeStatus')} value={status} onChange={(event) => setStatus(event.target.value)}>
                      <option value="">{t('notifications.keepStatus')}</option>
                      {STATUSES[item.type].filter((entry) => entry !== item.status).map((entry) => <option key={entry} value={entry}>{t(`notifications.status_.${entry}`, { defaultValue: entry })}</option>)}
                    </Select>
                  )}
                </div>
                {kindVisibility === 'public' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={email} onChange={(event) => setEmail(event.target.checked)} />{t('notifications.emailIt')}</label>}
                {kindVisibility === 'public' && finished && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reopen} onChange={(event) => setReopen(event.target.checked)} />{t('notifications.reopen')}</label>}
                <Problem error={post.error} />
                <Button type="submit" disabled={post.isPending || !text.trim()}>{t('notifications.postUpdate')}</Button>
              </form>
            </Card>
          )}
          <Card title={t('notifications.emails')}>
            {item.emails.length === 0 && <p>{t('notifications.noEmails')}</p>}
            <ul className="space-y-2">
              {item.emails.map((mail) => (
                <li key={mail.id} className="text-sm">
                  <Badge state={mail.status} label={t(`notifications.emailState.${mail.status}`)} /> {t(`notifications.emailKind.${mail.kind}`)} · {when(mail.sentAt ?? mail.dueAt, i18n.language)} · {mail.to.join(', ')}
                  {mail.status === 'sending' && <p className="opacity-80">{t('notifications.sendingHelp')}</p>}
                  {mail.error && <p className="text-red-700 dark:text-red-300">{mail.error}</p>}
                  {mail.rejected.length > 0 && <p className="text-amber-800 dark:text-amber-300">{t('notifications.rejected', { to: mail.rejected.join(', ') })}</p>}
                </li>
              ))}
            </ul>
            {canSend && (
              <div className="space-y-2">
                <Field label={t('notifications.resendTo')} hint={t('notifications.resendHint')} value={resendTo} onChange={(event) => setResendTo(event.target.value)} />
                <Confirm trigger={t('notifications.resend')} title={t('notifications.confirmResend')} confirm={t('notifications.resend')} cancel={t('notifications.cancel')} onConfirm={() => resend.mutate()} />
                <Problem error={resend.error} />
              </div>
            )}
          </Card>
          <Card title={t('notifications.auditTitle')}>
            {item.audit.length === 0 ? <p className="text-sm opacity-80">{t('notifications.auditEmpty')}</p> : (
              <ol className="space-y-1 text-sm">
                {item.audit.map((entry, at) => (
                  <li key={`${entry.at}-${at}`}>
                    <span className="opacity-70">{when(entry.at, i18n.language)}</span> · {entry.actor} · {t(`notifications.auditAction.${entry.action.replace('notifications.', '')}`, { defaultValue: entry.action })}
                    {typeof entry.detail.reason === 'string' && <span className="opacity-80"> — {entry.detail.reason}</span>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
          {canSend && (
            <Card title={t('notifications.archiveTitle')}>
              {item.archived ? <Button variant="secondary" onClick={() => restore.mutate()}>{t('notifications.restore')}</Button> : (
                <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); archive.mutate(); }}>
                  <Field label={t('notifications.reason')} required maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
                  <Button type="submit" variant="secondary" disabled={!reason.trim() || archive.isPending}>{t('notifications.archive')}</Button>
                </form>
              )}
              <Problem error={archive.error ?? restore.error} />
              <Notice tone="info">{t('notifications.retentionNote')}</Notice>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
