import { api, Button, Card, Confirm, Field, FileButton, useToast, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Attached, credentialLink, type PaperKind, type PaperView, proofFile, proofOf, type Quota } from '../papers.js';
import { type DeviceDetail, type DevicePage, linkSchema, type Near } from '../register.js';
import type { TemplateView } from '../templates.js';
import { when } from './common.js';
import { Refused } from './register-common.js';

const K = 'inventory.register';
const MB = 1024 * 1024;

export function ProofField({ value, onChange, required }: { value: string; onChange: (value: string) => void; required: boolean }) {
  const { t } = useTranslation();
  const send = useMutation({ mutationFn: (file: File) => upload<Attached>('/api/inventory/files', file), onSuccess: ({ fileId, name }) => onChange(proofFile(fileId, name)) });
  const proof = proofOf(value);
  if (proof && 'disposalFile' in proof) return <div className="flex flex-wrap items-center gap-3 text-sm"><span className="min-w-0 break-words"><span className="font-medium">{t(`${K}.proof`)}:</span> {proof.disposalFile.name}</span><Button variant="secondary" onClick={() => onChange('')}>{t(`${K}.remove`)}</Button></div>;
  return (
    <div className="space-y-2">
      <Field label={t(`${K}.disposal`)} hint={t(`${K}.disposalHint`)} type="url" required={required} aria-invalid={value !== '' && !proof} value={value} onChange={(event) => onChange(event.target.value)} />
      <FileButton label={t(`${K}.attachProof`)} disabled={send.isPending} onFiles={([file]) => send.mutate(file!)} />
      <Refused error={send.error} />
    </div>
  );
}

/** A device of the register to connect, found by its name. */
function Connect({ device, near, onDone }: { device: { id: string }; near: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const q = useDeferredValue(name.trim());
  const found = useQuery({ queryKey: ['inventory', 'devices', 'connect', q], enabled: q.length > 1, queryFn: () => api<DevicePage>('GET', `/api/inventory/devices?${new URLSearchParams({ q, view: 'in' })}`), placeholderData: (previous) => previous });
  const options = (found.data?.items ?? []).filter((entry) => entry.id !== device.id && !near.includes(entry.id));
  const chosen = options.find((entry) => [entry.name, entry.tag].some((value) => value !== '' && value.toLowerCase() === name.trim().toLowerCase()));
  const link = useMutation({ mutationFn: (other: string) => api('POST', `/api/inventory/devices/${device.id}/links`, { other }), onSuccess: () => { setName(''); onDone(); } });
  return (
    <form className="space-y-2" onSubmit={(event: FormEvent) => { event.preventDefault(); if (chosen) link.mutate(chosen.id); }}>
      <Field label={t(`${K}.connect`)} hint={t(`${K}.connectHint`)} list="connect-devices" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
      <datalist id="connect-devices">{options.slice(0, 20).map((entry) => <option key={entry.id} value={entry.name}>{entry.place}</option>)}</datalist>
      <Button type="submit" variant="secondary" disabled={!chosen} busy={link.isPending}>{t(`${K}.connectNow`)}</Button>
      <Refused error={link.error} />
    </form>
  );
}

export function Connections({ detail, template, writes, onOpen }: { detail: DeviceDetail; template: TemplateView; writes: boolean; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const refresh = () => queries.invalidateQueries({ queryKey: ['inventory'] });
  const near: Near[] = [...(detail.partOf ? [detail.partOf] : []), ...detail.parts];
  const unlink = useMutation({ mutationFn: (other: string) => api('DELETE', `/api/inventory/devices/${detail.device.id}/links/${other}`), onSuccess: refresh });
  const mayAdd = writes && template.tools.includes('links') && !detail.device.out && detail.device.state !== 'spare';
  if (!near.length && !mayAdd) return null;
  return (
    <section aria-label={t(`${K}.connected`)} className="space-y-2">
      <h3 className="font-semibold">{t(`${K}.connected`)}</h3>
      <ul className="space-y-1">
        {near.map((other) => (
          <li key={other.id} className="flex items-center justify-between gap-2">
            <button type="button" className="min-w-0 text-left break-words text-blue-700 underline dark:text-blue-300" onClick={() => onOpen(other.id)}>{other.name}</button>
            {writes && <Button variant="secondary" aria-label={t(`${K}.disconnectOne`, { name: other.name })} disabled={unlink.isPending} onClick={() => unlink.mutate(other.id)}>{t(`${K}.disconnect`)}</Button>}
          </li>
        ))}
      </ul>
      <Refused error={unlink.error} />
      {mayAdd && <Connect device={detail.device} near={near.map((other) => other.id)} onDone={() => void refresh()} />}
    </section>
  );
}

function AddLink({ kind, deviceId, onDone }: { kind: Exclude<PaperKind, 'disposal'>; deviceId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const add = useMutation({ mutationFn: () => api('POST', `/api/inventory/devices/${deviceId}/papers`, { kind, name: name.trim(), url: url.trim() }), onSuccess: () => { setName(''); setUrl(''); onDone(); } });
  const plain = linkSchema.safeParse(url).success;
  const right = kind === 'credential' ? credentialLink.safeParse(url).success : plain;
  return (
    <form className="space-y-3 pt-2" onSubmit={(event: FormEvent) => { event.preventDefault(); add.mutate(); }}>
      <Field label={t(`${K}.paperName`)} hint={t(`${K}.paperNameHint.${kind}`)} maxLength={255} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
      <Field label={t(`${K}.paperLink.${kind}`)} hint={plain && !right ? t(`${K}.linkWithSecret`) : t(`${K}.paperLinkHint.${kind}`)} type="url" aria-invalid={url !== '' && !right} autoComplete="off" value={url} onChange={(event) => setUrl(event.target.value)} />
      <Button type="submit" variant="secondary" disabled={!name.trim() || !right} busy={add.isPending}>{t(`${K}.addLink`)}</Button>
      <Refused error={add.error} />
    </form>
  );
}

/** The documents of a device and where its credentials are kept. The application keeps the address of a password, never the password. */
export function Papers({ detail, template, permissions }: { detail: DeviceDetail; template: TemplateView; permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const { id } = detail.device;
  const refresh = () => void queries.invalidateQueries({ queryKey: ['inventory'] });
  const writes = permissions.includes('inventory.devices.write');
  const opens = permissions.includes('inventory.credentials.read');
  const attach = useMutation({
    mutationFn: async (files: File[]) => { for (const file of files) { const { fileId, name } = await upload<Attached>('/api/inventory/files', file); await api('POST', `/api/inventory/devices/${id}/papers`, { kind: 'document', name, fileId }); } },
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: (paper: string) => api('DELETE', `/api/inventory/devices/${id}/papers/${paper}`), onSuccess: refresh });
  const list = (kind: PaperKind, title: string, more?: ReactNode) => {
    const papers = detail.papers.filter((paper) => paper.kind === kind);
    if (!papers.length && !more) return null;
    const words = (paper: PaperView) => paper.name || paper.url || '';
    return (
      <section aria-label={title} className="space-y-2">
        <h3 className="font-semibold">{title}</h3>
        <ul className="space-y-2">
          {papers.map((paper) => (
            <li key={paper.id} className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <a className="break-all text-blue-700 underline dark:text-blue-300" {...(paper.url ? { href: paper.url, target: '_blank', rel: 'noreferrer' } : { href: `/api/inventory/devices/${id}/papers/${paper.id}/file` })}>{words(paper)}</a>
                <span className="block text-sm opacity-80">{[paper.size !== null && t(`${K}.size`, { size: Math.max(0.1, paper.size / MB).toLocaleString(i18n.language, { maximumFractionDigits: 1 }) }), paper.by, when(paper.at, i18n.language)].filter(Boolean).join(' · ')}</span>
              </span>
              {writes && kind !== 'disposal' && <Confirm trigger={t(`${K}.remove`)} title={t(`${K}.removeTitle`, { name: words(paper) })} confirm={t(`${K}.remove`)} cancel={t('inventory.cancel')} busy={remove.isPending} onConfirm={() => remove.mutate(paper.id)} />}
            </li>
          ))}
        </ul>
        {more}
      </section>
    );
  };
  const folded = (kind: Exclude<PaperKind, 'disposal'>) => <details><summary className="cursor-pointer py-2 text-sm font-medium">{t(`${K}.addPaper.${kind}`)}</summary><AddLink kind={kind} deviceId={id} onDone={refresh} /></details>;
  return (
    <>
      {list('disposal', t(`${K}.proof`))}
      {list('document', t(`${K}.documents`), writes && template.tools.includes('documents') && <><FileButton label={t(`${K}.attach`)} multiple disabled={attach.isPending} onFiles={(files) => attach.mutate(files)} /><Refused error={attach.error} />{folded('document')}</>)}
      {opens && list('credential', t(`${K}.credentials`), writes && template.tools.includes('credentials') && folded('credential'))}
      {detail.hiddenCredentials > 0 && <p className="text-sm opacity-80">{t(`${K}.hiddenCredentials`, { count: detail.hiddenCredentials })}</p>}
      <Refused error={remove.error} />
    </>
  );
}

/** The room the attached files take, and how much they may. */
export function FileSpace() {
  const quota = useQuery({ queryKey: ['inventory', 'quota'], queryFn: () => api<Quota>('GET', '/api/inventory/files/quota') });
  return quota.data ? <Space key={quota.data.quotaMb} quota={quota.data} /> : <Refused error={quota.error} />;
}

function Space({ quota }: { quota: Quota }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const [limit, setLimit] = useState(String(quota.quotaMb));
  const wanted = Number(limit);
  const save = useMutation({ mutationFn: () => api('PUT', '/api/inventory/files/quota', { quotaMb: wanted }), onSuccess: async () => { await queries.invalidateQueries({ queryKey: ['inventory', 'quota'] }); toast('success', t('inventory.saved')); } });
  return (
    <Card title={t('inventory.sections.files')}>
      <p>{t(`${K}.space`, { used: (quota.used / MB).toLocaleString(i18n.language, { maximumFractionDigits: 1 }), limit: quota.quotaMb.toLocaleString(i18n.language) })}</p>
      <form className="max-w-xs space-y-3" onSubmit={(event: FormEvent) => { event.preventDefault(); save.mutate(); }}>
        <Field label={t(`${K}.spaceLimit`)} type="number" min={1} max={1_000_000} value={limit} onChange={(event) => setLimit(event.target.value)} />
        <Button type="submit" disabled={!Number.isInteger(wanted) || wanted < 1 || wanted > 1_000_000 || wanted === quota.quotaMb} busy={save.isPending}>{t('inventory.save')}</Button>
      </form>
      <Refused error={save.error} />
    </Card>
  );
}
