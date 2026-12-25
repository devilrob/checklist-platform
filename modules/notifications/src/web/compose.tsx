import { api, Button, ChoiceTile, Confirm, Field, Notice, Page, Pill, Select, StepItem, StepList, TextArea, useToast } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type FieldSpec, isLive, type Template, TYPES } from '../model.js';
import { addresses, badAddresses, BadAddresses, type Config, Frame, KIND_ICON, Missing, Problem, Tabs, useConfig } from './common.js';
import { type Draft, draftOf, dropDraft, keepDraft } from './draft.js';

interface Preview { subject: string; html: string }
type Me = { id: string; permissions: string[] };

/** The value once it has been still for a moment, so that each letter typed does not ask the server. */
export function useSettled<T>(value: T, wait = 400): T {
  const [settled, setSettled] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [key]);
  return settled;
}

const Step = ({ number, title, children }: { number: number; title: string; children: ReactNode }) => (
  <section aria-label={title} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
    <h2 className="flex items-center gap-3 text-base font-semibold"><span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-700 font-bold text-white">{number}</span>{title}</h2>
    {children}
  </section>
);

function Composer({ config, me }: { config: Config; me: Me }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>(() => draftOf(me.id));
  const change = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }));
  const { type } = draft;
  const fields = (type && draft.fields[type]) || {};
  const to = draft.to ?? config.defaults.to.join('\n');
  const cc = draft.cc ?? config.defaults.cc.join('\n');
  const bcc = draft.bcc ?? config.defaults.bcc.join('\n');
  const people = [to, cc, bcc].flatMap(addresses);
  const live = type !== null && isLive(type);
  const label = (key: string) => t(`notifications.fields.${key}`);

  const templates = useQuery({ queryKey: ['notifications', 'templates'], queryFn: () => api<Template[]>('GET', '/api/notifications/templates') });
  const mine = templates.data?.filter((entry) => entry.type === type) ?? [];
  const content = { type, fields, number: draft.number.trim() || undefined, templateId: draft.templateId || undefined };
  const settled = useSettled(content);
  const preview = useQuery({
    queryKey: ['notifications', 'preview', JSON.stringify(settled)], enabled: settled.type !== null, placeholderData: keepPreviousData,
    queryFn: () => api<Preview>('POST', '/api/notifications/incidents/preview', settled),
  });
  const body = () => ({ ...content, to: addresses(to), cc: addresses(cc), bcc: addresses(bcc) });
  const test = useMutation({ mutationFn: () => api<{ to: string }>('POST', '/api/notifications/incidents/test', body()), onSuccess: (result) => toast('success', t('notifications.testSent', { to: result.to })) });
  const send = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/notifications/incidents', { ...body(), id: draft.id, sendAt: draft.later ? draft.sendAt : undefined }),
    onSuccess: (result) => {
      dropDraft();
      void queries.invalidateQueries({ queryKey: ['notifications'] });
      void navigate({ to: '/notifications', search: { n: result.id } as never });
    },
  });
  // Kept after each change; not once it has been sent.
  useEffect(() => { if (!send.isSuccess) keepDraft(me.id, draft); }, [draft]);

  const specs = type ? config.specs[type] : [];
  const missing = specs.filter((spec) => spec.required && !(fields[spec.key] ?? '').trim());
  const badWindow = type === 'maintenance' && fields.starts_at && fields.ends_at && fields.ends_at <= fields.starts_at;
  const bad = badAddresses(to, cc, bcc).length > 0;
  const left = [...missing.map((spec) => label(spec.key)), ...(addresses(to).length ? [] : [label('to')]), ...(draft.later && !draft.sendAt ? [t('notifications.sendAt')] : [])];
  const blocked = left.length > 0 || bad || Boolean(badWindow) || !config.mailReady || (live && !config.publicUrlSet);

  const renderSpec = (spec: FieldSpec) => {
    const common = {
      label: `${label(spec.key)}${spec.required ? ' *' : ''}`, value: fields[spec.key] ?? '', maxLength: spec.max,
      onChange: (event: { target: { value: string } }) => change({ fields: { ...draft.fields, [type!]: { ...fields, [spec.key]: event.target.value } } }),
    };
    if (spec.kind === 'long' || spec.kind === 'html') return <TextArea key={spec.key} rows={5} {...common} />;
    if (spec.kind === 'when') return <Field key={spec.key} type="datetime-local" hint={t('notifications.inZone', { zone: config.zone })} {...common} />;
    return <Field key={spec.key} type={spec.kind === 'email' ? 'email' : 'text'} placeholder={t(`notifications.example.${spec.key}`, { defaultValue: '' })} {...common} />;
  };
  const optional = specs.filter((spec) => !spec.required);
  const [openOptional] = useState(Boolean(draft.number || draft.templateId || optional.some((spec) => fields[spec.key])));
  const [openCopies] = useState(Boolean(cc || bcc));
  const long = specs.filter((spec) => spec.required && spec.kind === 'when');
  return (
    <div className={type ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]' : 'space-y-4'}>
      <div className="min-w-0 space-y-4">
        <Missing config={config} live={live} permissions={me.permissions} />
        <Step number={1} title={t('notifications.whatKind')}>
          <div role="group" aria-label={t('notifications.whatKind')} className="grid gap-3 sm:grid-cols-2">
            {TYPES.map((entry) => (
              <ChoiceTile key={entry} icon={KIND_ICON[entry]} pressed={type === entry} onClick={() => change({ type: entry, templateId: '' })}>
                <strong className="block">{t(`notifications.types.${entry}`)}</strong><span className="text-sm">{t(`notifications.typeHelp.${entry}`)}</span>
              </ChoiceTile>
            ))}
          </div>
        </Step>
        {!type && (
          <StepList label={t('notifications.whatNext')}>
            <StepItem number={2} state="later" stateLabel={t('notifications.later')} title={t('notifications.whatHappens')} text={t('notifications.whatHappensHelp')} />
            <StepItem number={3} state="later" stateLabel={t('notifications.later')} title={t('notifications.whoAndWhen')} text={t('notifications.whoAndWhenHelp')} />
          </StepList>
        )}
        {type && (
          <>
            <Step number={2} title={t('notifications.whatHappens')}>
              {specs.filter((spec) => spec.required && spec.kind !== 'when').map(renderSpec)}
              {long.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{long.map(renderSpec)}</div>}
              {badWindow && <Notice tone="error">{t('notifications.errors.window_invalid')}</Notice>}
              <details open={openOptional}>
                <summary className="cursor-pointer text-sm font-medium">{t('notifications.moreDetails')}</summary>
                <div className="space-y-3 pt-3">
                  {optional.map(renderSpec)}
                  <Field label={t('notifications.ownNumber')} hint={t('notifications.ownNumberHint')} maxLength={60} value={draft.number} onChange={(event) => change({ number: event.target.value })} />
                  {mine.length > 1 && (
                    <Select label={t('notifications.template')} value={draft.templateId} onChange={(event) => change({ templateId: event.target.value })}>
                      <option value="">{t('notifications.defaultTemplate')}</option>
                      {mine.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                    </Select>
                  )}
                </div>
              </details>
            </Step>
            <Step number={3} title={t('notifications.whoAndWhen')}>
              <TextArea label={`${label('to')} *`} rows={2} value={to} onChange={(event) => change({ to: event.target.value })} />
              <p className="text-sm opacity-80">{t('notifications.oneEach')}</p>
              <details open={openCopies}>
                <summary className="cursor-pointer text-sm font-medium">{t('notifications.copies')}</summary>
                <div className="grid gap-3 pt-3 sm:grid-cols-2">
                  <TextArea label={label('cc')} rows={2} value={cc} onChange={(event) => change({ cc: event.target.value })} />
                  <TextArea label={label('bcc')} rows={2} value={bcc} onChange={(event) => change({ bcc: event.target.value })} />
                </div>
              </details>
              <BadAddresses values={[to, cc, bcc]} />
              <div role="group" aria-label={t('notifications.whenToSend')} className="flex flex-wrap gap-2">
                <Pill pressed={!draft.later} onClick={() => change({ later: false })}>{t('notifications.sendNow')}</Pill>
                <Pill pressed={draft.later} onClick={() => change({ later: true })}>{t('notifications.sendLater')}</Pill>
              </div>
              {draft.later && <Field label={t('notifications.sendAt')} hint={t('notifications.inZone', { zone: config.zone })} type="datetime-local" value={draft.sendAt} onChange={(event) => change({ sendAt: event.target.value })} />}
            </Step>
            {left.length > 0 && <p className="text-sm">{t('notifications.stillMissing', { fields: left.join(', ') })}</p>}
            <Problem error={send.error ?? test.error} />
            <div className="flex flex-wrap gap-2">
              <Confirm
                main trigger={t(draft.later ? 'notifications.schedule' : 'notifications.send')} confirm={t(draft.later ? 'notifications.schedule' : 'notifications.send')} cancel={t('notifications.cancel')}
                title={t(draft.later ? 'notifications.confirmSchedule' : 'notifications.confirmSend', { to: people.length > 5 ? t('notifications.addresses', { count: people.length }) : people.join(', '), when: draft.sendAt.replace('T', ' ') })}
                busy={send.isPending} disabled={blocked} onConfirm={() => send.mutate()}
              />
              <Button variant="secondary" busy={test.isPending} disabled={missing.length > 0 || bad || !config.mailReady} onClick={() => test.mutate()}>{t('notifications.sendTest')}</Button>
              <Confirm trigger={t('notifications.startOver')} title={t('notifications.confirmStartOver')} confirm={t('notifications.startOver')} cancel={t('notifications.cancel')} onConfirm={() => { dropDraft(); setDraft(draftOf(me.id)); }} />
            </div>
          </>
        )}
      </div>
      {type && (
        <section aria-label={t('notifications.preview')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 xl:sticky xl:top-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold">{t('notifications.preview')}</h2>
          <Problem error={preview.error} />
          {preview.data && <><p className="text-sm break-words"><span className="opacity-80">{t('notifications.subjectLine')}:</span> <strong>{preview.data.subject}</strong></p><Frame html={preview.data.html} title={t('notifications.preview')} /></>}
        </section>
      )}
    </div>
  );
}

export function ComposePage({ me }: { me: Me }) {
  const { t } = useTranslation();
  const config = useConfig();
  return (
    <Page wide title={t('notifications.title')}>
      <Tabs permissions={me.permissions} current="/notifications/new" />
      <Problem error={config.error} />
      {config.data && <Composer config={config.data} me={me} />}
    </Page>
  );
}
