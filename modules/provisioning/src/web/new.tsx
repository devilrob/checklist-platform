import { api, Button, Card, Field, Notice, Page, Select } from '@platform/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { itemOf } from '../cloud-read.js';
import { type CloudGroupView, type CloudItem, cloudKey, type CloudView, fitText, GRAPH_KINDS, type LookedUpUser, type MailboxView, MAX_AD_GROUPS, MAX_CLOUD_ITEMS, type NormalizedPlan, type Recommendations } from '../model.js';
import { reconcile } from '../recommend.js';
import { ModeBanner, Problem, Tabs, useConfig } from './common.js';

interface Reviewed { plan: NormalizedPlan; version: string; privileged: { dn: string; cn: string; allowed: boolean }[]; unverified: { dn: string; cn: string }[]; taken: boolean; simulated: boolean }
interface Found { dn: string; cn: string; copy: boolean; allowed: boolean }

/** One permission on one shared mailbox, as a plan holds it. */
const boxItem = (box: { smtp: string; name: string }, right: NonNullable<CloudItem['right']>): CloudItem => ({ graphId: box.smtp, name: fitText(box.name, 200) || box.smtp, kind: 'mailbox', right });

/** The value after the person stops typing for a moment: the directory is not asked at every key. */
function useSettled<T>(value: T, ms = 600): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

const BLANK = { firstName: '', lastName: '', sam: '', admin: false, targetOu: '', department: '', office: '', title: '', company: '', description: '' };

function Creator({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const config = useConfig();
  const [form, setForm] = useState(BLANK);
  const [groups, setGroups] = useState<string[]>([]);
  const [cloud, setCloud] = useState<CloudItem[]>([]);
  const [boxes, setBoxes] = useState<CloudItem[]>([]);
  const [template, setTemplate] = useState('');
  const [copied, setCopied] = useState<LookedUpUser | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [draft, setDraft] = useState({ graphId: '', name: '', kind: 'security' as CloudItem['kind'] });
  const [password, setPassword] = useState('');
  const [operator, setOperator] = useState({ username: '', password: '' });
  const [confirmation, setConfirmation] = useState({ reason: '', password: '' });
  const [reviewed, setReviewed] = useState<Reviewed | null>(null);
  // One id per creation: a second click or a retry after a lost answer finds the same request.
  const id = useRef(crypto.randomUUID());
  const change = (changes: Partial<typeof form>) => { setReviewed(null); setForm((current) => ({ ...current, ...changes })); };
  const body = () => ({ mode: copied ? 'template' : 'manual', templateSam: copied?.sam, ...form, adGroups: groups, cloudItems: [...cloud, ...boxes] });

  const groupsNow = useRef(groups);
  groupsNow.current = groups;
  const automatic = useRef(new Set<string>());
  const declined = useRef(new Set<string>());
  // The same for Microsoft 365 groups, by their identifier.
  const automaticCloud = useRef(new Set<string>());
  const declinedCloud = useRef(new Set<string>());
  // And for shared mailboxes, by address and permission.
  const automaticBoxes = useRef(new Set<string>());
  const declinedBoxes = useRef(new Set<string>());
  // Some of what was to be chosen by itself did not fit in a plan.
  const [capped, setCapped] = useState(false);
  const [cloudQuery, setCloudQuery] = useState('');
  const [cloudFound, setCloudFound] = useState<CloudView | null>(null);
  const cloudSearch = useMutation({ mutationFn: () => api<CloudView>('GET', `/api/provisioning/lookup/cloud-groups?q=${encodeURIComponent(cloudQuery.trim())}`), onSuccess: setCloudFound });
  const lookup = useMutation({
    mutationFn: () => api<LookedUpUser>('GET', `/api/provisioning/lookup/user?identity=${encodeURIComponent(template.trim())}`),
    onSuccess: (user) => {
      setCopied(user);
      setReviewed(null);
      automatic.current.clear();
      // The model's Microsoft 365 groups that are safe to give come with the copy; the rest are listed below, with why they are not.
      const wantedCloud = user.cloud.groups.flatMap((group) => (group.auto ? [itemOf(group)] : [])).flatMap((item) => (item ? [item] : []));
      const items = wantedCloud.slice(0, MAX_CLOUD_ITEMS);
      const wantedAd = user.groups.filter((group) => group.copy).map((group) => group.dn);
      const wantedBoxes = user.mailboxes.assignable ? user.mailboxes.items.flatMap((box) => box.auto.map((right) => boxItem(box, right))) : [];
      const givenBoxes = wantedBoxes.slice(0, MAX_CLOUD_ITEMS - items.length);
      automaticBoxes.current = new Set(givenBoxes.map(cloudKey));
      declinedBoxes.current.clear();
      setBoxes(givenBoxes);
      setCapped(items.length < wantedCloud.length || givenBoxes.length < wantedBoxes.length || wantedAd.length > MAX_AD_GROUPS);
      automaticCloud.current = new Set(items.map((item) => item.graphId));
      declinedCloud.current.clear();
      setCloud(items);
      setGroups(wantedAd.slice(0, MAX_AD_GROUPS));
      setForm((current) => ({ ...current, targetOu: user.ou, department: fitText(user.department, 120), office: fitText(user.office, 120), title: fitText(user.title, 120), company: fitText(user.company, 120), description: fitText(user.description, 300) }));
    },
  });
  const search = useMutation({ mutationFn: () => api<Found[]>('GET', `/api/provisioning/lookup/groups?q=${encodeURIComponent(query.trim())}`), onSuccess: setFound });
  const review = useMutation({ mutationFn: () => api<Reviewed>('POST', '/api/provisioning/plan', body()), onSuccess: setReviewed });
  const create = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/provisioning/requests', {
      ...body(), id: id.current, planVersion: reviewed?.version, password,
      ...(reviewed && !reviewed.simulated ? { operator } : {}), ...(reviewed?.privileged.length ? { confirmation } : {}),
    }),
    onSuccess: (made) => void navigate({ to: '/provisioning/$id', params: { id: made.id } }),
  });
  // People with the same role usually have the same groups: offered when nobody is being copied.
  const [roleDepartment = '', roleOffice = '', roleTitle = ''] = JSON.parse(useSettled(JSON.stringify([form.department.trim(), form.office.trim(), form.title.trim()]))) as string[];
  const role = { department: roleDepartment, office: roleOffice, title: roleTitle };
  const scopes = useQuery({
    queryKey: ['provisioning', 'scopes', role.department, role.office],
    queryFn: () => api<{ departments: string[]; offices: string[]; titles: string[] }>('GET', `/api/provisioning/lookup/scopes?department=${encodeURIComponent(role.department)}&office=${encodeURIComponent(role.office)}`),
    staleTime: 60_000, retry: false,
  });
  const similar = useQuery({
    queryKey: ['provisioning', 'similar', role.department, role.office, role.title],
    queryFn: () => api<Recommendations>('GET', `/api/provisioning/recommendations?department=${encodeURIComponent(role.department)}&office=${encodeURIComponent(role.office)}&title=${encodeURIComponent(role.title)}`),
    enabled: !copied && role.department !== '', staleTime: 60_000, retry: false,
  });
  // The groups nearly everyone in the role has are put in the plan for it. They follow the role: when it changes, the ones that no
  // longer apply leave, unless the person chose them. A group the person removed is not put back.
  const suggestions = similar.data;
  useEffect(() => {
    if (copied) return;
    const required = (suggestions?.groups ?? []).filter((group) => group.decision === 'required' && group.copy).map((group) => group.dn);
    const current = groupsNow.current;
    const next = reconcile(current, automatic.current, declined.current, required);
    const fitting = next.groups.slice(0, MAX_AD_GROUPS);
    automatic.current = new Set([...next.automatic].filter((dn) => fitting.includes(dn)));
    setCapped(next.groups.length > fitting.length);
    if (fitting.length === current.length && fitting.every((dn, index) => dn === current[index])) return;
    setReviewed(null);
    setGroups(fitting);
  }, [suggestions, copied, role.department]);
  const cloudNow = useRef(cloud);
  cloudNow.current = cloud;
  useEffect(() => {
    if (copied) return;
    // A read that did not work says nothing about the role: what was chosen for it stays.
    if (suggestions && suggestions.cloud.status !== 'ok') return;
    const views = new Map((suggestions?.cloud.groups ?? []).map((group) => [group.id, group] as const));
    const required = [...views.values()].filter((group) => group.auto && group.addable).map((group) => group.id);
    const current = cloudNow.current;
    const next = reconcile(current.map((item) => item.graphId), automaticCloud.current, declinedCloud.current, required);
    const fitting = next.groups.slice(0, MAX_CLOUD_ITEMS);
    automaticCloud.current = new Set([...next.automatic].filter((id) => fitting.includes(id)));
    if (next.groups.length > fitting.length) setCapped(true);
    const kept = new Map(current.map((item) => [item.graphId, item] as const));
    const items = fitting.flatMap((id) => { const known = kept.get(id) ?? (views.has(id) ? itemOf(views.get(id)!) : null); return known ? [known] : []; });
    if (items.length === current.length && items.every((item, index) => item.graphId === current[index]?.graphId)) return;
    setReviewed(null);
    setCloud(items);
  }, [suggestions, copied, role.department]);
  const boxesNow = useRef(boxes);
  boxesNow.current = boxes;
  useEffect(() => {
    if (copied) return;
    // Data that could not be had says nothing about the role: what was chosen stays. No role at all asks for none.
    const view = suggestions?.mailboxes;
    if (view && view.status !== 'ok' && view.status !== 'stale') return;
    const wanted = new Map((view?.assignable ? view.items : []).flatMap((box) => box.auto.map((right) => boxItem(box, right))).map((item) => [cloudKey(item), item] as const));
    const current = boxesNow.current;
    const next = reconcile(current.map(cloudKey), automaticBoxes.current, declinedBoxes.current, [...wanted.keys()]);
    const fitting = next.groups.slice(0, MAX_CLOUD_ITEMS);
    automaticBoxes.current = new Set([...next.automatic].filter((key) => fitting.includes(key)));
    const kept = new Map(current.map((item) => [cloudKey(item), item] as const));
    const items = fitting.flatMap((key) => { const known = kept.get(key) ?? wanted.get(key); return known ? [known] : []; });
    if (items.length === current.length && items.every((item, index) => cloudKey(item) === cloudKey(current[index]!))) return;
    setReviewed(null);
    setBoxes(items);
  }, [suggestions, copied, role.department]);
  const toggleBox = (item: CloudItem) => {
    const key = cloudKey(item);
    setReviewed(null);
    automaticBoxes.current.delete(key);
    const chosen = boxesNow.current.some((entry) => cloudKey(entry) === key);
    if (chosen) declinedBoxes.current.add(key.toLowerCase());
    else declinedBoxes.current.delete(key.toLowerCase());
    setBoxes((current) => (chosen ? current.filter((entry) => cloudKey(entry) !== key) : [...current, item]));
  };
  const tooMany = cloud.length + boxes.length > MAX_CLOUD_ITEMS;
  const addCloud = (view: CloudGroupView) => {
    const item = itemOf(view);
    if (!item || cloud.length >= MAX_CLOUD_ITEMS) return;
    setReviewed(null);
    automaticCloud.current.delete(item.graphId);
    declinedCloud.current.delete(item.graphId);
    setCloud((current) => [...current.filter((entry) => entry.graphId !== item.graphId), item]);
  };
  const removeCloud = (graphId: string) => {
    setReviewed(null);
    automaticCloud.current.delete(graphId);
    declinedCloud.current.add(graphId);
    setCloud((current) => current.filter((entry) => entry.graphId !== graphId));
  };
  const toggle = (dn: string) => {
    setReviewed(null);
    // What the person touches is theirs from then on: it does not follow the role any more.
    automatic.current.delete(dn);
    setGroups((current) => {
      if (current.includes(dn)) { declined.current.add(dn.toLowerCase()); return current.filter((entry) => entry !== dn); }
      declined.current.delete(dn.toLowerCase());
      return current.length >= MAX_AD_GROUPS ? current : [...current, dn];
    });
  };
  const refused = reviewed?.privileged.filter((group) => !group.allowed) ?? [];
  const toConfirm = reviewed?.privileged.filter((group) => group.allowed) ?? [];
  const blocked = reviewed && (reviewed.taken || refused.length > 0 || reviewed.unverified.length > 0);
  const unsigned = reviewed && ((!reviewed.simulated && (!operator.username.trim() || !operator.password)) || (toConfirm.length > 0 && (confirmation.reason.trim().length < 10 || !confirmation.password)));
  const extras = Boolean(form.sam || form.targetOu || form.department || form.office || form.title || form.company || form.description || form.admin);
  const cn = (dn: string) => /^CN=((?:\\.|[^,\\])*)/i.exec(dn)?.[1] ?? dn;

  return (
    <Page title={t('provisioning.title')}>
      <Tabs permissions={permissions} current="/provisioning/new" />
      {config.data && <ModeBanner mode={config.data.mode} />}
      {config.data && !config.data.ready && (
        <Notice tone="error">{t('provisioning.notReady')} {permissions.includes('provisioning.manage') ? <Link to="/provisioning/settings" className="font-semibold underline">{t('provisioning.openSettings')}</Link> : t('provisioning.askAdmin')}</Notice>
      )}
      <Card title={t('provisioning.copyTitle')}>
        <p className="text-sm opacity-80">{t('provisioning.copyHelp')}</p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label={t('provisioning.templateUser')} value={template} onChange={(event) => setTemplate(event.target.value)} />
          <Button variant="secondary" disabled={!template.trim() || lookup.isPending} onClick={() => lookup.mutate()}>{t('provisioning.lookUp')}</Button>
        </div>
        <Problem error={lookup.error} />
        {copied && (
          <p className="text-sm">{t('provisioning.copiedFromUser', { name: copied.displayName, count: copied.groups.filter((group) => group.copy).length })}
            {copied.groups.some((group) => !group.copy) && <> {t('provisioning.notCopied', { groups: copied.groups.filter((group) => !group.copy).map((group) => `${group.cn} (${t(`provisioning.why.${group.why}`)})`).join(', ') })}</>}
          </p>
        )}
      </Card>
      <Card title={t('provisioning.person')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`${t('provisioning.firstName')} *`} value={form.firstName} onChange={(event) => change({ firstName: event.target.value })} />
          <Field label={`${t('provisioning.lastName')} *`} value={form.lastName} onChange={(event) => change({ lastName: event.target.value })} />
        </div>
        <details open={extras} className="space-y-3">
          <summary className="cursor-pointer text-sm font-medium">{t('provisioning.moreDetails')}</summary>
          <div className="grid gap-3 pt-3 sm:grid-cols-2">
          <Field label={t('provisioning.username')} hint={t('provisioning.usernameHint')} value={form.sam} maxLength={20} onChange={(event) => change({ sam: event.target.value })} />
          <Field label={t('provisioning.ou')} hint={t('provisioning.ouHint', { ou: config.data?.defaultOu ?? '' })} value={form.targetOu} onChange={(event) => change({ targetOu: event.target.value })} />
          <Field label={t('provisioning.department')} list="role-departments" value={form.department} onChange={(event) => change({ department: event.target.value })} />
          <Field label={t('provisioning.office')} list="role-offices" value={form.office} onChange={(event) => change({ office: event.target.value })} />
          <Field label={t('provisioning.jobTitle')} list="role-titles" value={form.title} onChange={(event) => change({ title: event.target.value })} />
          <Field label={t('provisioning.company')} value={form.company} onChange={(event) => change({ company: event.target.value })} />
          <div className="sm:col-span-2"><Field label={t('provisioning.description')} value={form.description} onChange={(event) => change({ description: event.target.value })} /></div>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.admin} onChange={(event) => change({ admin: event.target.checked })} /> {t('provisioning.adminAccount')}</label>
        </details>
        <datalist id="role-departments">{scopes.data?.departments.map((entry) => <option key={entry} value={entry} />)}</datalist>
        <datalist id="role-offices">{scopes.data?.offices.map((entry) => <option key={entry} value={entry} />)}</datalist>
        <datalist id="role-titles">{scopes.data?.titles.map((entry) => <option key={entry} value={entry} />)}</datalist>
      </Card>
      {!copied && suggestions && suggestions.groups.length > 0 && (
        <Card title={t('provisioning.similarTitle')}>
          <p className="text-sm opacity-80">{t('provisioning.similarHelp', { count: suggestions.matched, scope: t(`provisioning.scope.${suggestions.scope}`) })}{suggestions.truncated && ` ${t('provisioning.similarTruncated')}`}</p>
          <ul className="space-y-1">
            {suggestions.groups.map((group) => (
              <li key={group.dn} className="flex flex-wrap items-center gap-2">
                <span>{group.cn}</span>
                <span className="text-sm opacity-80">{t('provisioning.coverage', { percent: Math.round(group.coverage * 100) })}</span>
                {group.copy
                  ? <Button variant="secondary" disabled={groups.includes(group.dn)} onClick={() => toggle(group.dn)}>{t('provisioning.add')}</Button>
                  : <span className="text-sm opacity-80">{t(`provisioning.why.${group.why}`)}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {tooMany && <Notice tone="error">{t('provisioning.tooMany', { cloud: MAX_CLOUD_ITEMS })}</Notice>}
      {capped && <Notice tone="info">{t('provisioning.capped', { ad: MAX_AD_GROUPS, cloud: MAX_CLOUD_ITEMS })}</Notice>}
      <Card title={t('provisioning.adGroups')}>
        {groups.length === 0 && <p>{t('provisioning.none')}</p>}
        <ul className="space-y-1">
          {groups.map((dn) => <li key={dn} className="flex items-center gap-2"><span>{cn(dn)}</span><Button variant="secondary" onClick={() => toggle(dn)}>{t('provisioning.remove')}</Button></li>)}
        </ul>
        <div className="flex flex-wrap items-end gap-2">
          <Field label={t('provisioning.findGroup')} value={query} onChange={(event) => setQuery(event.target.value)} />
          <Button variant="secondary" disabled={query.trim().length < 2 || search.isPending} onClick={() => search.mutate()}>{t('provisioning.search')}</Button>
        </div>
        <Problem error={search.error} />
        <ul className="space-y-1">
          {found.map((group) => (
            <li key={group.dn} className="flex items-center gap-2">
              <span>{group.cn}</span>
              {group.copy || group.allowed
                ? <Button variant="secondary" disabled={groups.includes(group.dn)} onClick={() => toggle(group.dn)}>{t(group.allowed ? 'provisioning.addPrivileged' : 'provisioning.add')}</Button>
                : <span className="text-sm opacity-80">{t('provisioning.why.privileged')}</span>}
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t('provisioning.cloudGroups')}>
        <p className="text-sm opacity-80">{t('provisioning.cloudHelp')}</p>
        <ul className="space-y-1">
          {cloud.map((item) => <li key={item.graphId} className="flex items-center gap-2"><span>{item.name}</span><Button variant="secondary" onClick={() => removeCloud(item.graphId)}>{t('provisioning.remove')}</Button></li>)}
          {boxes.map((item) => <li key={cloudKey(item)} className="flex items-center gap-2"><span>{item.name} ({t(`provisioning.mailboxRights.${item.right}`)})</span><Button variant="secondary" onClick={() => toggleBox(item)}>{t('provisioning.remove')}</Button></li>)}
        </ul>
        {copied && <CloudChoices title={t('provisioning.cloudOfModel', { name: copied.displayName })} view={copied.cloud} chosen={cloud} onAdd={addCloud} />}
        {!copied && suggestions && suggestions.cloud.status !== 'off' && <CloudChoices title={t('provisioning.cloudOfRole', { count: suggestions.cloud.sampled ?? 0 })} view={suggestions.cloud} chosen={cloud} onAdd={addCloud} />}
        <div className="flex flex-wrap items-end gap-2">
          <Field label={t('provisioning.cloudSearch')} value={cloudQuery} onChange={(event) => setCloudQuery(event.target.value)} />
          <Button variant="secondary" disabled={cloudQuery.trim().length < 2 || cloudSearch.isPending} onClick={() => cloudSearch.mutate()}>{t('provisioning.search')}</Button>
        </div>
        {cloudFound && <CloudChoices title={t('provisioning.cloudResults')} view={cloudFound} chosen={cloud} onAdd={addCloud} />}
        <details>
          <summary className="cursor-pointer text-sm">{t('provisioning.cloudByHand')}</summary>
        <div className="grid items-end gap-2 sm:grid-cols-4">
          <Field label={t('provisioning.groupName')} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          <Field label={t('provisioning.groupId')} value={draft.graphId} onChange={(event) => setDraft({ ...draft, graphId: event.target.value })} />
          <Select label={t('provisioning.kind')} value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as CloudItem['kind'] })}>
            {GRAPH_KINDS.map((kind) => <option key={kind} value={kind}>{t(`provisioning.kinds.${kind}`)}</option>)}
          </Select>
          <Button variant="secondary" disabled={!draft.name.trim() || !draft.graphId.trim()} onClick={() => { setReviewed(null); setCloud([...cloud.filter((entry) => entry.graphId !== draft.graphId.trim()), { ...draft, name: draft.name.trim(), graphId: draft.graphId.trim() }]); setDraft({ graphId: '', name: '', kind: 'security' }); }}>{t('provisioning.add')}</Button>
        </div>
        </details>
      </Card>
      {copied && copied.mailboxes.status !== 'off' && <Mailboxes title={t('provisioning.mailboxesOfModel', { name: copied.displayName })} view={copied.mailboxes} chosen={boxes} onToggle={toggleBox} />}
      {!copied && suggestions && suggestions.mailboxes.status !== 'off' && <Mailboxes title={t('provisioning.mailboxesOfRole')} view={suggestions.mailboxes} chosen={boxes} onToggle={toggleBox} />}
      <Field label={t('provisioning.passwordOptional')} hint={t('provisioning.passwordOptionalHint')} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={tooMany || review.isPending || !form.firstName.trim() || !form.lastName.trim()} onClick={() => review.mutate()}>{t('provisioning.review')}</Button>
        {(!form.firstName.trim() || !form.lastName.trim()) && <span className="text-sm text-slate-600 dark:text-slate-400">{t('provisioning.reviewNeeds')}</span>}
      </div>
      <Problem error={review.error ?? create.error} />
      {reviewed && (
        <Card title={t('provisioning.willCreate')}>
          <dl className="grid gap-1 sm:grid-cols-2">
            <dt>{t('provisioning.displayName')}</dt><dd>{reviewed.plan.displayName}</dd>
            <dt>{t('provisioning.username')}</dt><dd>{reviewed.plan.sam}</dd>
            <dt>{t('provisioning.address')}</dt><dd>{reviewed.plan.upn}</dd>
            <dt>{t('provisioning.ou')}</dt><dd>{reviewed.plan.targetOu}{copied && reviewed.plan.targetOu === copied.ou ? ` (${t('provisioning.ouCopied', { name: copied.displayName })})` : ''}</dd>
            <dt>{t('provisioning.aliases')}</dt><dd>{(reviewed.plan.proxyAddresses ?? []).map((address) => address.replace(/^smtp:/i, '')).join(', ') || '—'}</dd>
            <dt>{t('provisioning.adGroups')}</dt><dd>{reviewed.plan.adGroups.map(cn).join(', ') || t('provisioning.none')}</dd>
            <dt>{t('provisioning.cloudGroups')}</dt><dd>{reviewed.plan.cloudItems.map((item) => (item.right ? `${item.name} (${t(`provisioning.mailboxRights.${item.right}`)})` : item.name)).join(', ') || t('provisioning.none')}</dd>
          </dl>
          {reviewed.taken && <Notice tone="error">{t('provisioning.errors.username_taken')}</Notice>}
          {refused.length > 0 && <Notice tone="error">{t('provisioning.errors.privileged_groups')} {refused.map((group) => group.cn).join(', ')}</Notice>}
          {reviewed.unverified.length > 0 && <Notice tone="error">{t('provisioning.errors.unverified_groups')} {reviewed.unverified.map((group) => group.cn).join(', ')}</Notice>}
          <Notice tone={reviewed.simulated ? 'success' : 'info'}>{t(reviewed.simulated ? 'provisioning.willSimulate' : 'provisioning.willCreateReal')}</Notice>
          {!blocked && toConfirm.length > 0 && (
            <div className="space-y-2">
              <Notice tone="error">{t('provisioning.privilegedWarning')} {toConfirm.map((group) => group.cn).join(', ')}</Notice>
              <Field label={t('provisioning.reason')} hint={t('provisioning.reasonHint')} value={confirmation.reason} onChange={(event) => setConfirmation({ ...confirmation, reason: event.target.value })} />
              <Field label={t('provisioning.yourPassword')} hint={t('provisioning.yourPasswordHint')} type="password" autoComplete="current-password" value={confirmation.password} onChange={(event) => setConfirmation({ ...confirmation, password: event.target.value })} />
            </div>
          )}
          {!blocked && !reviewed.simulated && (
            <div className="space-y-2">
              <p className="text-sm opacity-80">{t('provisioning.operatorHelp')}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('provisioning.operatorUser')} autoComplete="off" value={operator.username} onChange={(event) => setOperator({ ...operator, username: event.target.value })} />
                <Field label={t('provisioning.operatorPassword')} type="password" autoComplete="off" value={operator.password} onChange={(event) => setOperator({ ...operator, password: event.target.value })} />
              </div>
            </div>
          )}
          <Button disabled={Boolean(blocked) || Boolean(unsigned) || create.isPending} onClick={() => create.mutate()}>{t(reviewed.simulated ? 'provisioning.simulate' : 'provisioning.create')}</Button>
        </Card>
      )}
    </Page>
  );
}

/** Microsoft 365 groups read from the cloud: the ones a plan may hold have a button, the others say why not. */
function CloudChoices({ title, view, chosen, onAdd }: { title: string; view: CloudView; chosen: CloudItem[]; onAdd: (group: CloudGroupView) => void }) {
  const { t } = useTranslation();
  if (view.status !== 'ok') return <Notice tone="info">{t(`provisioning.cloudStatus.${view.status}`)}</Notice>;
  if (!view.groups.length) return <p className="text-sm opacity-80">{t('provisioning.cloudNone')}</p>;
  return (
    <div className="space-y-1">
      <h4 className="text-sm font-medium">{title}</h4>
      <ul className="space-y-1">
        {view.groups.map((group) => (
          <li key={group.id} className="flex flex-wrap items-center gap-2">
            <span>{group.name}</span>
            <span className="text-sm opacity-80">{t(`provisioning.cloudTypes.${group.type}`)}{group.coverage < 1 && ` · ${t('provisioning.coverage', { percent: Math.round(group.coverage * 100) })}`}</span>
            {group.addable
              ? <Button variant="secondary" disabled={chosen.some((item) => item.graphId === group.id)} onClick={() => onAdd(group)}>{t('provisioning.add')}</Button>
              : <span className="text-sm opacity-80">{t(`provisioning.cloudWhy.${group.why ?? 'unknown'}`)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Shared mailboxes of the model or of the role, read from Exchange; chosen permission by permission when writing is on. */
function Mailboxes({ title, view, chosen, onToggle }: { title: string; view: MailboxView; chosen: CloudItem[]; onToggle: (item: CloudItem) => void }) {
  const { t, i18n } = useTranslation();
  return (
    <Card title={title}>
      {view.status !== 'ok' && <Notice tone="info">{t(`provisioning.mailboxStatus.${view.status}`)}</Notice>}
      {view.items.length > 0 && (
        <ul className="space-y-1">
          {view.items.map((box) => (
            <li key={box.smtp} className="flex flex-wrap items-center gap-2">
              <span>{box.name}</span>
              <span className="text-sm opacity-80">{box.smtp}{!view.assignable && ` · ${box.rights.map((right) => t(`provisioning.mailboxRights.${right}`)).join(', ')}`}{box.coverage < 1 && ` · ${t('provisioning.coverage', { percent: Math.round(box.coverage * 100) })}`}</span>
              {view.assignable && box.rights.map((right) => (
                <label key={right} className="flex items-center gap-1 text-sm">
                  <input type="checkbox" checked={chosen.some((item) => cloudKey(item) === cloudKey(boxItem(box, right)))} onChange={() => onToggle(boxItem(box, right))} /> {t(`provisioning.mailboxRights.${right}`)}
                </label>
              ))}
            </li>
          ))}
        </ul>
      )}
      {!view.items.length && view.syncedAt && <p className="text-sm opacity-80">{t('provisioning.mailboxNone')}</p>}
      <p className="text-sm opacity-80">{view.syncedAt && `${t('provisioning.mailboxAsOf', { when: new Date(view.syncedAt).toLocaleString(i18n.language) })} `}{view.unread > 0 && `${t('provisioning.mailboxUnread', { count: view.unread })} `}{!view.assignable && t('provisioning.mailboxNotAssigned')}</p>
    </Card>
  );
}

export const NewPage = Creator;
