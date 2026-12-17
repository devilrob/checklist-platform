import { api, Button, Card, Field, Notice, Page, Select, Table, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActivityRow, ImportResult } from '../pin.js';
import { Problem } from './common.js';

export function ActivityPage() {
  const { t, i18n } = useTranslation();
  const [kind, setKind] = useState('');
  const activity = useQuery({ queryKey: ['printers', 'activity'], queryFn: () => api<ActivityRow[]>('GET', '/api/printers/activity') });
  const rows = (activity.data ?? []).filter((row) => !kind || row.kind === kind);
  return (
    <Page title={t('printers.activity')}>
      <Link to="/printers" className="text-sm underline">{t('printers.back')}</Link>
      <p className="text-sm opacity-80">{t('printers.activityHint')}</p>
      <Select label={t('printers.activity')} value={kind} onChange={(event) => setKind(event.target.value)}>
        <option value="">{t('printers.filterAll')}</option>
        <option value="email">{t('printers.kinds.email')}</option>
        <option value="export">{t('printers.kinds.export')}</option>
      </Select>
      <Problem error={activity.error} />
      {activity.data && rows.length === 0 && <p>{t('printers.activityEmpty')}</p>}
      {rows.length > 0 && (
        <Card>
          <Table headings={[t('printers.when'), t('printers.activity'), t('printers.by'), t('printers.peopleCol')]}>
            {rows.map((row, index) => (
              <tr key={index}>
                <td>{new Date(row.at).toLocaleString(i18n.language)}</td>
                <td>{t(`printers.kinds.${row.kind}`)}</td>
                <td>{row.actor}</td>
                <td>{row.people.join(', ')}{row.count > row.people.length && ` +${row.count - row.people.length}`}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </Page>
  );
}

export function ImportPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [domain, setDomain] = useState('');
  const [department, setDepartment] = useState('');
  const run = useMutation({
    mutationFn: () => upload<ImportResult>(`/api/printers/import?${new URLSearchParams({ domain, department })}`, file!),
    onSettled: () => queries.invalidateQueries({ queryKey: ['printers'] }),
  });
  return (
    <Page title={t('printers.importTitle')}>
      <Link to="/printers" className="text-sm underline">{t('printers.back')}</Link>
      <p className="text-sm opacity-80">{t('printers.importHint')}</p>
      <Card>
        <label className="block text-sm">
          {t('printers.importFile')}
          <input type="file" accept=".csv,.json,.zip" className="mt-1 block" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <Field label={t('printers.importDomain')} value={domain} onChange={(event) => setDomain(event.target.value)} />
        <Field label={t('printers.importDepartment')} value={department} onChange={(event) => setDepartment(event.target.value)} />
        <Button disabled={!file || run.isPending} onClick={() => run.mutate()}>{t('printers.importRun')}</Button>
      </Card>
      <Problem error={run.error} />
      {run.data && (
        <>
          <Notice tone={run.data.refused.length ? 'info' : 'success'}>{t('printers.importResult', { created: run.data.created, rows: run.data.rows })}</Notice>
          {run.data.refused.length > 0 && (
            <Card title={t('printers.importSkipped')}>
              <Table headings={[t('printers.row'), t('printers.username'), t('printers.reason')]}>
                {run.data.refused.map((item) => (
                  <tr key={item.row}><td>{item.row}</td><td>{item.username ?? ''}</td><td>{t(`printers.reasons.${item.reason}`, { defaultValue: item.reason })}</td></tr>
                ))}
              </Table>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
