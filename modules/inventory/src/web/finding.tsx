import { api, Badge, Button, Field, Notice, Select, SidePanel, StepItem, StepList, type StepState, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FindingDetail, FindingView } from '../model.js';
import { Problem, when } from './common.js';

export const KEY = ['inventory', 'vulns'];
export const base = '/api/inventory/vulnerabilities';
export const usePeople = () => useQuery({ queryKey: [...KEY, 'assignees'], queryFn: () => api<{ id: string; name: string }[]>('GET', `${base}/assignees`) });

const WORKING = ['OPEN', 'ASSIGNED', 'IN_REMEDIATION', 'REOPENED'];
export const SEVERITY_TONE = { critical: 'bad', high: 'warn', medium: 'neutral', low: 'neutral' } as const;
export const SLA_TONE = { overdue: 'bad', due_soon: 'warn', on_track: 'ok', paused: 'neutral', closed: 'neutral' } as const;

const EMPTY = { userId: '', reason: '', details: '', ticket: '', justification: '', controls: '', expires: '' };

/** What a person can do with a finding, sent with an id so that a retry never does it twice. */
function useAct(id: string, onDone: () => void) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({ path, ...body }: { path: string } & Record<string, unknown>) => api<FindingDetail>('POST', `${base}/findings/${id}/${path}`, { ...body, clientId: crypto.randomUUID() }),
    onSuccess: () => { onDone(); void queries.invalidateQueries({ queryKey: KEY }); },
  });
}

/** The four steps of a finding; only the one that comes now asks for something. */
function Steps({ detail, canWork }: { detail: FindingDetail; canWork: boolean }) {
  const { t } = useTranslation();
  const finding = detail.finding;
  const [form, setForm] = useState(EMPTY);
  const set = (changes: Partial<typeof EMPTY>) => setForm((current) => ({ ...current, ...changes }));
  const people = usePeople();
  const act = useAct(finding.id, () => setForm(EMPTY));
  const send = (body: Record<string, unknown>) => act.mutate({ path: 'actions', ...body });
  const { status } = finding;
  const [owned, written] = [Boolean(finding.assigneeId), finding.evidence.length > 0];
  const fixing = status === 'IN_REMEDIATION' || status === 'PENDING_VALIDATION';
  const fixed = status === 'REMEDIATED';
  const states: StepState[] = [
    owned || fixed ? 'done' : 'now',
    fixing || fixed ? 'done' : owned ? 'now' : 'later',
    fixed || (fixing && written) ? 'done' : fixing ? 'now' : 'later',
    fixed ? 'done' : fixing && written ? 'now' : 'later',
  ];
  const step = (index: number, name: string, children?: ReactNode) => (
    <StepItem number={index + 1} state={states[index]!} stateLabel={t(`inventory.steps.state.${states[index]!}`)} title={t(`inventory.vulns.path.${name}`)} text={index === 0 && finding.assigneeName ? finding.assigneeName : states[index] === 'now' ? t(`inventory.vulns.path.${name}Text`) : undefined}>{children}</StepItem>
  );
  const chooser = (
    <Select label={t('inventory.vulns.assignTo')} value={form.userId} onChange={(event) => set({ userId: event.target.value })}>
      <option value="">{t('inventory.vulns.choose')}</option>
      {people.data?.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
    </Select>
  );
  const evidence = (
    <form className="w-full space-y-2" onSubmit={(event) => { event.preventDefault(); send({ action: 'record_evidence', details: form.details, ticket: form.ticket }); }}>
      <TextArea label={t('inventory.vulns.details')} rows={2} value={form.details} onChange={(event) => set({ details: event.target.value })} />
      <Field label={t('inventory.vulns.ticket')} value={form.ticket} onChange={(event) => set({ ticket: event.target.value })} />
      <Button type="submit" busy={act.isPending} disabled={form.details.trim().length < 5 || !form.ticket.trim()}>{t('inventory.vulns.record')}</Button>
    </form>
  );
  return (
    <>
      <StepList stacked label={t('inventory.vulns.path.title')}>
        {step(0, 'owner', canWork && !fixed && (owned ? (
          <details className="w-full">
            <summary className="cursor-pointer underline">{t('inventory.vulns.reassign')}</summary>
            <form className="space-y-2 pt-2" onSubmit={(event) => { event.preventDefault(); send({ action: 'assign', userId: form.userId, reason: form.reason }); }}>
              {chooser}
              <Field label={t('inventory.vulns.reason')} value={form.reason} onChange={(event) => set({ reason: event.target.value })} />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" busy={act.isPending} disabled={!form.userId || form.reason.trim().length < 5}>{t('inventory.vulns.reassign')}</Button>
                <Button variant="secondary" disabled={form.reason.trim().length < 5 || act.isPending} onClick={() => send({ action: 'unassign', reason: form.reason })}>{t('inventory.vulns.unassign')}</Button>
              </div>
            </form>
          </details>
        ) : (
          <form className="w-full space-y-2" onSubmit={(event) => { event.preventDefault(); send({ action: 'assign', userId: form.userId }); }}>
            {chooser}
            <Button type="submit" busy={act.isPending} disabled={!form.userId}>{t('inventory.vulns.assign')}</Button>
          </form>
        )))}
        {step(1, 'fix', canWork && states[1] === 'now' && <Button busy={act.isPending} onClick={() => send({ action: 'start_remediation' })}>{t('inventory.vulns.start')}</Button>)}
        {step(2, 'write', (
          <>
            {written && <Written finding={finding} />}
            {canWork && fixing && (written ? <details className="w-full"><summary className="cursor-pointer underline">{t('inventory.vulns.path.more')}</summary><div className="pt-2">{evidence}</div></details> : evidence)}
          </>
        ))}
        {step(3, 'confirm')}
      </StepList>
      <Problem error={act.error} />
    </>
  );
}

const Written = ({ finding }: { finding: FindingDetail['finding'] }) => <ul className="w-full space-y-1 text-sm">{finding.evidence.map((item) => <li key={item.at}><strong>{item.ticket}</strong>: {item.details} <span className="opacity-80">({item.by})</span></li>)}</ul>;

/** For what cannot be fixed now: someone asks, someone else decides. */
function Risk({ detail, permissions }: { detail: FindingDetail; permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const { finding } = detail;
  const { risk } = finding;
  const [form, setForm] = useState(EMPTY);
  const set = (changes: Partial<typeof EMPTY>) => setForm((current) => ({ ...current, ...changes }));
  const act = useAct(finding.id, () => setForm(EMPTY));
  if (risk?.status === 'pending') {
    return (
      <section aria-label={t('inventory.vulns.riskPending')} className="space-y-2 rounded-md bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
        <strong className="block">{t('inventory.vulns.riskPending')}</strong>
        <p>{t('inventory.vulns.riskBy', { who: risk.requestedBy, when: when(risk.expiresAt, i18n.language) })}</p>
        <p>{risk.justification}</p>
        <p>{risk.controls}</p>
        {permissions.includes('inventory.vulns.approve') && (
          <>
            <Field label={t('inventory.vulns.reason')} hint={t('inventory.vulns.rejectHint')} value={form.reason} onChange={(event) => set({ reason: event.target.value })} />
            <div className="flex flex-wrap gap-2">
              <Button busy={act.isPending} disabled={form.reason !== '' && form.reason.trim().length < 5} onClick={() => act.mutate({ path: 'risk/approve', reason: form.reason || undefined })}>{t('inventory.vulns.approve')}</Button>
              <Button variant="secondary" disabled={act.isPending || form.reason.trim().length < 5} onClick={() => act.mutate({ path: 'risk/reject', reason: form.reason })}>{t('inventory.vulns.reject')}</Button>
            </div>
          </>
        )}
        <Problem error={act.error} />
      </section>
    );
  }
  if (risk?.status === 'approved' && finding.status === 'RISK_ACCEPTED') return <Notice tone="info">{t('inventory.vulns.riskApproved', { when: when(risk.expiresAt, i18n.language), who: risk.approvedBy ?? '' })}</Notice>;
  if (!permissions.includes('inventory.vulns.work') || !WORKING.includes(finding.status)) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium">{t('inventory.vulns.cannotFix')}</summary>
      <form className="space-y-2 pt-2" onSubmit={(event) => { event.preventDefault(); act.mutate({ path: 'actions', action: 'request_risk', justification: form.justification, controls: form.controls, expiresAt: new Date(`${form.expires}T23:59:59Z`).toISOString() }); }}>
        <TextArea label={t('inventory.vulns.riskJustification')} rows={2} value={form.justification} onChange={(event) => set({ justification: event.target.value })} />
        <TextArea label={t('inventory.vulns.riskControls')} rows={2} value={form.controls} onChange={(event) => set({ controls: event.target.value })} />
        <Field label={t('inventory.vulns.riskExpires')} type="date" value={form.expires} onChange={(event) => set({ expires: event.target.value })} />
        <Button type="submit" busy={act.isPending} disabled={form.justification.trim().length < 10 || form.controls.trim().length < 10 || !form.expires}>{t('inventory.vulns.riskAsk')}</Button>
        <Problem error={act.error} />
      </form>
    </details>
  );
}

interface DocumentInfo { id: string; kind: 'remediation' | 'risk'; version: number; createdBy: string; createdAt: string }

function Documents({ finding, canWork }: { finding: FindingView; canWork: boolean }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const docs = useQuery({ queryKey: [...KEY, 'documents', finding.id], queryFn: () => api<DocumentInfo[]>('GET', `${base}/findings/${finding.id}/documents`) });
  const make = useMutation({
    mutationFn: (kind: DocumentInfo['kind']) => api<DocumentInfo & { reused: boolean }>('POST', `${base}/findings/${finding.id}/documents`, { kind }),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: [...KEY, 'documents', finding.id] }); },
  });
  const kinds: DocumentInfo['kind'][] = [];
  if (['IN_REMEDIATION', 'PENDING_VALIDATION', 'REMEDIATED'].includes(finding.status)) kinds.push('remediation');
  if (finding.status === 'RISK_ACCEPTED' && finding.risk?.status === 'approved') kinds.push('risk');
  if (!docs.data?.length && (!canWork || !kinds.length)) return <Problem error={docs.error} />;
  return (
    <section className="space-y-2 text-sm">
      <h3 className="font-semibold">{t('inventory.vulns.documents')}</h3>
      <Problem error={docs.error ?? make.error} />
      <ul className="space-y-1">
        {docs.data?.map((doc) => <li key={doc.id}><a className="underline" href={`${base}/documents/${doc.id}`}>{t(`inventory.vulns.make.${doc.kind}`)} v{doc.version}</a> · {doc.createdBy} · {when(doc.createdAt, i18n.language)}</li>)}
      </ul>
      {canWork && kinds.map((kind) => <Button key={kind} variant="secondary" busy={make.isPending} onClick={() => make.mutate(kind)}>{t('inventory.vulns.makeRecord', { name: t(`inventory.vulns.make.${kind}`) })}</Button>)}
      {make.data && <p role="status">{t(make.data.reused ? 'inventory.vulns.documentSame' : 'inventory.vulns.documentMade')}</p>}
    </section>
  );
}

/** One finding beside the list: what it is, how to fix it, and the step that comes now. */
export function FindingPanel({ id, permissions, onClose }: { id: string; permissions: string[]; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const detail = useQuery({ queryKey: [...KEY, 'finding', id], queryFn: () => api<FindingDetail>('GET', `${base}/findings/${id}`) });
  const finding = detail.data?.finding;
  const canWork = permissions.includes('inventory.vulns.work');
  return (
    <SidePanel label={`${t('inventory.vulns.detail')}: ${finding?.title ?? ''}`} icon="shield" title={finding?.title ?? t('inventory.vulns.detail')} subtitle={finding && `${finding.hostname || finding.assetKey} · ${finding.ip}`} close={t('inventory.vulns.close')} onClose={onClose}>
      <Problem error={detail.error} />
      {detail.data && finding && (
        <>
          <div className="flex flex-wrap gap-2">
            <Badge tone={SEVERITY_TONE[finding.bucket]}>{t(`inventory.vulns.buckets.${finding.bucket}`)} ({finding.severity})</Badge>
            <Badge>{t(`inventory.vulns.statuses.${finding.status}`)}</Badge>
            <Badge tone={SLA_TONE[finding.sla.state]}>{t(`inventory.vulns.slas.${finding.sla.state}`)} · {new Date(finding.sla.dueAt).toLocaleDateString(i18n.language)}</Badge>
          </div>
          {!finding.inInventory && <Notice tone="info">{t('inventory.vulns.notInInventory')}</Notice>}
          {finding.summary && <p className="text-sm break-words">{finding.summary}</p>}
          {finding.solution && <div className="rounded-md bg-blue-50 p-3 text-sm break-words dark:bg-blue-950/50"><strong className="block">{t('inventory.vulns.howToFix')}</strong>{finding.solution}</div>}
          {finding.status !== 'RISK_ACCEPTED' && finding.status !== 'EXCLUDED_BY_POLICY'
            ? <Steps key={finding.status} detail={detail.data} canWork={canWork} />
            : finding.evidence.length > 0 && <section className="space-y-2"><h3 className="text-sm font-semibold">{t('inventory.vulns.details')}</h3><Written finding={finding} /></section>}
          <Risk detail={detail.data} permissions={permissions} />
          <Documents finding={finding} canWork={canWork} />
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">{t('inventory.vulns.history')}</summary>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 pt-2">
              <dt className="opacity-80">{t('inventory.vulns.service')}</dt><dd>{finding.port}/{finding.protocol}</dd>
              {finding.cves.length > 0 && <><dt className="opacity-80">{t('inventory.vulns.cves')}</dt><dd className="break-words">{finding.cves.join(', ')}</dd></>}
              <dt className="opacity-80">{t('inventory.vulns.firstSeen')}</dt><dd>{when(finding.firstSeen, i18n.language)}</dd>
              <dt className="opacity-80">{t('inventory.vulns.lastSeen')}</dt><dd>{when(finding.lastSeen, i18n.language)}</dd>
            </dl>
            <ul className="space-y-1 pt-2">
              {detail.data.events.map((event) => <li key={`${event.at}-${event.rule}`}>{when(event.at, i18n.language)} · {t(`inventory.vulns.rules.${event.rule}`, { defaultValue: event.rule })} · {event.actor}</li>)}
            </ul>
          </details>
        </>
      )}
    </SidePanel>
  );
}
