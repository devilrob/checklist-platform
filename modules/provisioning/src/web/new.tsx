import { api, Button, ChoiceTile, Confirm, Field, Notice, Page, Select, Step, useSettled } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adChoice, type Choice, cloudChoice, follow, fromPerson, fromRole, mailboxChoice, nameOf, pathOf, toggle } from '../choose.js';
import { itemOf } from '../cloud-read.js';
import { type CloudGroupView, type CloudItem, fitText, GRAPH_KINDS, type LookedUpUser, type MailboxView, MAX_AD_GROUPS, MAX_CLOUD_ITEMS, type NormalizedPlan, type Recommendations } from '../model.js';
import { type Account, type Config, GroupLine, GroupSearch, isAccount, isReasoned, type Me, ModeBanner, type Offer, OperatorFields, OuField, PersonSearch, Problem, type Reasoned, ReasonFields, Tabs, useConfig, useWhen } from './common.js';
import { type Draft, draftOf, dropDraft, type Form, keepDraft, NOTHING, type Way } from './draft.js';

interface Reviewed { plan: NormalizedPlan; version: string; privileged: { dn: string; cn: string; allowed: boolean }[]; unverified: { dn: string; cn: string }[]; taken: boolean; simulated: boolean }
type Detail = 'department' | 'office' | 'title' | 'company' | 'description';

const WAYS = [['copy', 'users'], ['role', 'company'], ['hand', 'check']] as const;
const LINES = 'divide-y divide-slate-200 dark:divide-slate-800';

function Creator({ config, me }: { config: Config; me: Me }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => draftOf(me.id));
  const { form, way, chosen } = draft;
  const change = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }));
  const write = (changes: Partial<Form>) => setDraft((current) => ({ ...current, form: { ...current.form, ...changes } }));
  const flip = (choice: Choice) => setDraft((current) => ({ ...current, ...toggle(current.chosen, current.declined, choice) }));
  // Never part of the draft: they are gone when the screen is left.
  const [password, setPassword] = useState('');
  const [operator, setOperator] = useState<Account>({ username: '', password: '' });
  const [reasoned, setReasoned] = useState<Reasoned>({ reason: '', password: '' });

  const model = useQuery({
    queryKey: ['provisioning', 'model', draft.copy], enabled: way === 'copy' && draft.copy !== '', staleTime: 60_000, retry: false,
    queryFn: () => api<LookedUpUser>('GET', `/api/provisioning/lookup/user?identity=${encodeURIComponent(draft.copy)}`),
  });
  const person = way === 'copy' && draft.copy ? model.data : undefined;
  /** What was typed, also when it was emptied on purpose; otherwise what the person copied has. The server does the same. */
  const value = (key: Detail) => form[key] ?? ((person && fitText(person[key], key === 'description' ? 300 : 120)) || (key === 'company' ? config.company : ''));

  const typedRole = { department: value('department').trim(), office: value('office').trim(), title: value('title').trim() };
  const role = useSettled(typedRole, 600);
  const settling = JSON.stringify(role) !== JSON.stringify(typedRole);
  const asked = Object.entries(role).map(([key, text]) => `${key}=${encodeURIComponent(text)}`).join('&');
  const scopes = useQuery({
    queryKey: ['provisioning', 'scopes', role.department, role.office], enabled: config.reading, staleTime: 60_000, retry: false,
    queryFn: () => api<{ departments: string[]; offices: string[]; titles: string[] }>('GET', `/api/provisioning/lookup/scopes?${asked}`),
  });
  const similar = useQuery({ queryKey: ['provisioning', 'similar', asked], queryFn: () => api<Recommendations>('GET', `/api/provisioning/recommendations?${asked}`), enabled: way === 'role' && role.department !== '', staleTime: 60_000, retry: false });
  const alike = way === 'role' && role.department && !settling ? similar.data : undefined;

  // What comes with a person or a role goes in once for each of them. When another one is picked it leaves; what was added by hand stays.
  const source = way === 'copy' && draft.copy ? `copy:${draft.copy}` : way === 'role' && typedRole.department ? `role:${asked}` : NOTHING;
  const wanted = person ? fromPerson(person) : alike ? fromRole(alike) : source === NOTHING ? [] : null;
  const pending = settling && way === 'role' ? true : draft.applied !== source;
  useEffect(() => {
    if (!pending || !wanted || (settling && way === 'role')) return;
    setDraft((current) => ({ ...current, ...follow(current.chosen, current.declined, wanted), applied: source }));
  }, [pending, source, wanted !== null, settling]);

  const names = { firstName: form.firstName.trim(), lastName: form.lastName.trim() };
  const content = {
    ...form, mode: way === 'copy' ? 'template' : 'manual', templateSam: way === 'copy' ? draft.copy : undefined,
    adGroups: chosen.flatMap((entry) => (entry.dn ? [entry.dn] : [])), cloudItems: chosen.flatMap((entry) => (entry.item ? [entry.item] : [])),
  };
  const now = JSON.stringify(content);
  const review = useMutation({ mutationFn: (body: string) => api<Reviewed>('POST', '/api/provisioning/plan', JSON.parse(body)) });
  // Only for exactly what was reviewed: any change afterwards asks for another look.
  const reviewed = review.variables === now ? review.data : undefined;
  const create = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/provisioning/requests', {
      ...content, id: draft.id, planVersion: reviewed!.version, password,
      ...(!reviewed!.simulated && { operator }), ...(reviewed!.privileged.length > 0 && { confirmation: reasoned }),
    }),
    onSuccess: (made) => {
      dropDraft();
      void queries.invalidateQueries({ queryKey: ['provisioning'] });
      void navigate({ to: '/provisioning', search: { r: made.id } as never });
    },
  });
  // Kept after each change; not once it has been created.
  useEffect(() => { if (!create.isSuccess) keepDraft(me.id, draft); }, [draft]);

  const left = [!names.firstName && t('provisioning.firstName'), !names.lastName && t('provisioning.lastName'), !way && t('provisioning.whatToGive'), way === 'copy' && !draft.copy && t('provisioning.whoToCopy')].filter(Boolean);
  const refused = reviewed?.privileged.filter((group) => !group.allowed) ?? [];
  const toConfirm = reviewed?.privileged.filter((group) => group.allowed) ?? [];
  const blocked = Boolean(reviewed && (reviewed.taken || refused.length > 0 || reviewed.unverified.length > 0));
  const unsigned = Boolean(reviewed && ((!reviewed.simulated && !isAccount(operator)) || (toConfirm.length > 0 && !isReasoned(reasoned))));
  const [openMore] = useState(Boolean(form.sam || form.targetOu || form.admin || form.company !== undefined || form.description !== undefined));

  const text = (key: Detail, label: string, list?: string) => <Field label={t(`provisioning.${label}`)} list={list} maxLength={key === 'description' ? 300 : 120} value={value(key)} onChange={(event) => write({ [key]: event.target.value })} />;
  const has = (choice: Choice) => chosen.some((entry) => entry.key === choice.key);
  const offer = (choice: Choice, why?: string, label?: string): Offer => ({ ...(has(choice) ? { why: t('provisioning.alreadyChosen') } : why && { why }), ...(label && { label }), onAdd: () => flip(choice) });
  const cloudOffer = (group: CloudGroupView): Offer => {
    const item = itemOf(group);
    return item ? offer(cloudChoice(item)) : { why: t(`provisioning.cloudWhy.${group.why ?? 'unknown'}`), onAdd: () => undefined };
  };
  const share = (coverage: number) => (coverage < 1 ? t('provisioning.coverage', { percent: Math.round(coverage * 100) }) : t('provisioning.everybody'));
  const cloudView = person?.cloud ?? alike?.cloud;
  const mailboxes = person?.mailboxes ?? alike?.mailboxes;
  // What goes in by itself is already in the list beside: here is only what is left to decide, and what cannot be given.
  const others = {
    ad: person ? person.groups.filter((group) => !group.copy) : (alike?.groups ?? []).filter((group) => !group.copy || group.decision === 'suggested' || !has(adChoice(group.dn, group.cn))),
    cloud: cloudView?.groups.filter((group) => { const item = itemOf(group); return !item || !group.auto || !has(cloudChoice(item)); }) ?? [],
  };

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="min-w-0 space-y-4">
        <Step number={1} title={t('provisioning.whoIsIt')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`${t('provisioning.firstName')} *`} autoComplete="off" maxLength={60} value={form.firstName} onChange={(event) => write({ firstName: event.target.value })} />
            <Field label={`${t('provisioning.lastName')} *`} autoComplete="off" maxLength={60} value={form.lastName} onChange={(event) => write({ lastName: event.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {text('department', 'department', 'role-departments')}
            {text('office', 'office', 'role-offices')}
            {text('title', 'jobTitle', 'role-titles')}
          </div>
          <datalist id="role-departments">{scopes.data?.departments.map((entry) => <option key={entry} value={entry} />)}</datalist>
          <datalist id="role-offices">{scopes.data?.offices.map((entry) => <option key={entry} value={entry} />)}</datalist>
          <datalist id="role-titles">{scopes.data?.titles.map((entry) => <option key={entry} value={entry} />)}</datalist>
          <details open={openMore}>
            <summary className="cursor-pointer text-sm font-medium">{t('provisioning.moreDetails')}</summary>
            <div className="grid gap-3 pt-3 sm:grid-cols-2">
              <Field label={t('provisioning.username')} hint={t('provisioning.usernameHint')} autoComplete="off" value={form.sam} maxLength={20} onChange={(event) => write({ sam: event.target.value })} />
              <OuField label={t('provisioning.ou')} hint={t('provisioning.ouHint', { ou: pathOf(person?.ou || config.defaultOu) })} value={form.targetOu} onChange={(targetOu) => write({ targetOu })} />
              {text('company', 'company')}
              {text('description', 'description')}
            </div>
            <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={form.admin} onChange={(event) => write({ admin: event.target.checked })} /> {t('provisioning.adminAccount')}</label>
          </details>
        </Step>

        <Step number={2} title={t('provisioning.whatToGive')}>
          <div role="group" aria-label={t('provisioning.whatToGive')} className="grid gap-3 lg:grid-cols-3">
            {WAYS.map(([key, icon]) => (
              <ChoiceTile key={key} icon={icon} pressed={way === key} onClick={() => { if (way !== key) change({ way: key as Way, declined: [] }); }}>
                <strong className="block">{t(`provisioning.ways.${key}`)}</strong><span className="text-sm">{t(`provisioning.wayHelp.${key}`)}</span>
              </ChoiceTile>
            ))}
          </div>
          {way === 'copy' && !draft.copy && <PersonSearch path="/api/provisioning/lookup/people" label={t('provisioning.whoToCopy')} onPick={(picked) => change({ copy: picked.sam, declined: [] })} />}
          {way === 'copy' && draft.copy && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
              <span className="min-w-0 flex-1 break-words">{person ? t('provisioning.sameAs', { name: person.displayName || person.sam }) : draft.copy}</span>
              <Button variant="secondary" onClick={() => change({ copy: '', declined: [] })}>{t('provisioning.anotherPerson')}</Button>
            </div>
          )}
          {way === 'copy' && draft.copy && <><Problem error={model.error} />{model.isFetching && !person && <p role="status" className="text-sm">{t('provisioning.reading')}</p>}</>}
          {way === 'role' && !typedRole.department && <Notice tone="info">{t('provisioning.roleNeedsDepartment')}</Notice>}
          {way === 'role' && typedRole.department && (
            <>
              <Problem error={similar.error} />
              {similar.error && <Button variant="secondary" busy={similar.isFetching} onClick={() => void similar.refetch()}>{t('provisioning.tryAgain')}</Button>}
              {!alike && !similar.error && <p role="status" className="text-sm">{t('provisioning.reading')}</p>}
              {alike && <p className="text-sm">{alike.matched ? t('provisioning.similarHelp', { count: alike.matched, scope: t(`provisioning.scope.${alike.scope}`) }) : t('provisioning.nobodyAlike')}{alike.truncated && ` ${t('provisioning.similarTruncated')}`}</p>}
            </>
          )}
          {draft.capped && <Notice tone="info">{t('provisioning.capped', { ad: MAX_AD_GROUPS, cloud: MAX_CLOUD_ITEMS })}</Notice>}
          {others.ad.length > 0 && (
            <details open={!person}>
              <summary className="cursor-pointer text-sm font-medium">{t(person ? 'provisioning.notCopied' : 'provisioning.alsoCommon', { count: others.ad.length })}</summary>
              <ul className={LINES}>
                {others.ad.map((group) => <GroupLine key={group.dn} name={group.cn} {...('coverage' in group && { note: share(group.coverage as number) })} offer={offer(adChoice(group.dn, group.cn), group.copy ? undefined : t(`provisioning.why.${group.why}`))} />)}
              </ul>
            </details>
          )}
          {cloudView && cloudView.status !== 'ok' && !(cloudView.status === 'off' && !config.cloud) && <Notice tone="info">{t(`provisioning.cloudStatus.${cloudView.status}`)}</Notice>}
          {others.cloud.length > 0 && (
            <details open={!person}>
              <summary className="cursor-pointer text-sm font-medium">{t('provisioning.alsoCloud', { count: others.cloud.length })}</summary>
              <ul className={LINES}>{others.cloud.map((group) => <GroupLine key={group.id} name={group.name} note={[t(`provisioning.cloudTypes.${group.type}`), !person && share(group.coverage)].filter(Boolean).join(' · ')} offer={cloudOffer(group)} />)}</ul>
            </details>
          )}
          {mailboxes && mailboxes.status !== 'off' && <Mailboxes view={mailboxes} has={has} onToggle={flip} />}
          {way && (way !== 'copy' || draft.copy) && (
            <>
              <GroupSearch
                label={t('provisioning.addAnother')}
                ad={(group) => offer(adChoice(group.dn, group.cn), group.copy || group.allowed ? undefined : t('provisioning.why.privileged'), group.allowed ? t('provisioning.addPrivileged') : undefined)}
                {...(config.cloud && { cloud: cloudOffer })}
              />
              {config.cloud && <ByIdentifier onAdd={(item) => { if (!has(cloudChoice(item))) flip(cloudChoice(item)); }} />}
            </>
          )}
        </Step>

        <Step number={3} title={t('provisioning.checkAndCreate')}>
          <Field label={t('provisioning.passwordOptional')} hint={t('provisioning.passwordOptionalHint')} type="password" autoComplete="new-password" maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
          {left.length > 0 && <p className="text-sm">{t('provisioning.stillMissing', { fields: left.join(', ') })}</p>}
          <Problem error={review.variables === now ? review.error : null} />
          {reviewed && (
            <section aria-label={t('provisioning.willCreate')} className="space-y-3 rounded-lg border border-slate-300 p-4 dark:border-slate-700">
              <h3 className="font-semibold">{t('provisioning.willCreate')}</h3>
              <Plan plan={reviewed.plan} />
              {reviewed.taken && <Notice tone="error">{t('provisioning.errors.username_taken')}</Notice>}
              {refused.length > 0 && <Notice tone="error">{t('provisioning.errors.privileged_groups')} {refused.map((group) => group.cn).join(', ')}</Notice>}
              {reviewed.unverified.length > 0 && <Notice tone="error">{t('provisioning.errors.unverified_groups')} {reviewed.unverified.map((group) => group.cn).join(', ')}</Notice>}
              <Notice tone={reviewed.simulated ? 'success' : 'info'}>{t(reviewed.simulated ? 'provisioning.willSimulate' : 'provisioning.willCreateReal')}</Notice>
              {!blocked && toConfirm.length > 0 && (
                <div className="space-y-2">
                  <Notice tone="error">{t('provisioning.privilegedWarning')} {toConfirm.map((group) => group.cn).join(', ')}</Notice>
                  <ReasonFields value={reasoned} onChange={setReasoned} />
                </div>
              )}
              {!blocked && !reviewed.simulated && <OperatorFields help={t('provisioning.operatorHelp')} value={operator} onChange={setOperator} />}
              <Problem error={create.error} />
              <Button busy={create.isPending} disabled={blocked || unsigned} onClick={() => create.mutate()}>{t(reviewed.simulated ? 'provisioning.simulate' : 'provisioning.create')}</Button>
            </section>
          )}
          <div className="flex flex-wrap gap-2">
            {!reviewed && <Button busy={review.isPending} disabled={left.length > 0 || pending} onClick={() => review.mutate(now)}>{t('provisioning.review')}</Button>}
            <Confirm trigger={t('provisioning.startOver')} title={t('provisioning.confirmStartOver')} confirm={t('provisioning.startOver')} cancel={t('provisioning.cancel')} onConfirm={() => { dropDraft(); setDraft(draftOf(me.id)); setPassword(''); setOperator({ username: '', password: '' }); setReasoned({ reason: '', password: '' }); }} />
          </div>
        </Step>
      </div>
      <Chosen chosen={chosen} onRemove={flip} />
    </div>
  );
}

/** Everything the person will be given, in one place, wherever it came from. */
function Chosen({ chosen, onRemove }: { chosen: Choice[]; onRemove: (choice: Choice) => void }) {
  const { t } = useTranslation();
  const parts = [
    { title: t('provisioning.adGroups'), list: chosen.filter((entry) => entry.dn) },
    { title: t('provisioning.cloudGroups'), list: chosen.filter((entry) => entry.item && !entry.item.right) },
    { title: t('provisioning.sharedMailboxes'), list: chosen.filter((entry) => entry.item?.right) },
  ].filter((part) => part.list.length > 0);
  return (
    <section aria-label={t('provisioning.willHave')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-base font-semibold">{t('provisioning.willHave')}</h2>
      {parts.length === 0 && <p className="text-sm">{t('provisioning.nothingChosen')}</p>}
      {parts.map(({ title, list }) => (
        <div key={title}>
          <h3 className="text-sm font-semibold">{title} ({list.length})</h3>
          <ul className={LINES}>
            {list.map((entry) => (
              <li key={entry.key} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 break-words" title={entry.dn}>{entry.name}{entry.item?.right && <span className="block text-sm opacity-80">{t(`provisioning.mailboxRights.${entry.item.right}`)}</span>}</span>
                <Button variant="secondary" aria-label={`${t('provisioning.remove')}: ${entry.name}${entry.item?.right ? ` (${t(`provisioning.mailboxRights.${entry.item.right}`)})` : ''}`} onClick={() => onRemove(entry)}>{t('provisioning.remove')}</Button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {parts.some((part) => part.list.some((entry) => entry.item)) && <p className="text-sm opacity-80">{t('provisioning.cloudHelp')}</p>}
    </section>
  );
}

/** Exactly what the server would create, every value included. */
function Plan({ plan }: { plan: NormalizedPlan }) {
  const { t } = useTranslation();
  const facts: [string, string][] = [
    ['displayName', plan.displayName], ['username', plan.sam], ['address', plan.upn], ['ou', pathOf(plan.targetOu)], ['department', plan.department], ['office', plan.office], ['jobTitle', plan.title], ['company', plan.company], ['description', plan.description],
    ['aliases', (plan.proxyAddresses ?? []).map((address) => address.replace(/^smtp:/i, '')).join(', ')], ['adGroups', plan.adGroups.map(nameOf).join(', ')],
    ['cloudGroups', plan.cloudItems.map((item) => (item.right ? `${item.name} (${t(`provisioning.mailboxRights.${item.right}`)})` : item.name)).join(', ')],
  ];
  return <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">{facts.map(([label, value]) => <div key={label}><dt className="opacity-80">{t(`provisioning.${label}`)}</dt><dd className="font-medium break-words">{value || '—'}</dd></div>)}</dl>;
}

/** Shared mailboxes of the person or of the role, read from Exchange; chosen permission by permission when writing is on. */
function Mailboxes({ view, has, onToggle }: { view: MailboxView; has: (choice: Choice) => boolean; onToggle: (choice: Choice) => void }) {
  const { t } = useTranslation();
  const when = useWhen();
  return (
    <details open={view.assignable && view.items.length > 0}>
      <summary className="cursor-pointer text-sm font-medium">{t('provisioning.sharedMailboxes')} ({view.items.length})</summary>
      <div className="space-y-2 pt-2">
        {view.status !== 'ok' && <Notice tone="info">{t(`provisioning.mailboxStatus.${view.status}`)}</Notice>}
        <ul className={LINES}>
          {view.items.map((box) => (
            <li key={box.smtp} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0"><span className="block break-words">{box.name}</span><span className="block text-sm break-all opacity-80">{box.smtp}{box.coverage < 1 && ` · ${t('provisioning.coverage', { percent: Math.round(box.coverage * 100) })}`}</span></span>
              {view.assignable ? (
                <span className="flex flex-wrap gap-3">
                  {box.rights.map((right) => (
                    <label key={right} className="flex items-center gap-1 text-sm">
                      <input type="checkbox" checked={has(mailboxChoice(box, right))} onChange={() => onToggle(mailboxChoice(box, right))} /> {t(`provisioning.mailboxRights.${right}`)}
                    </label>
                  ))}
                </span>
              ) : <span className="text-sm opacity-80">{box.rights.map((right) => t(`provisioning.mailboxRights.${right}`)).join(', ')}</span>}
            </li>
          ))}
        </ul>
        <p className="text-sm opacity-80">{view.syncedAt && `${t('provisioning.mailboxAsOf', { when: when(view.syncedAt) })} `}{view.unread > 0 && `${t('provisioning.mailboxUnread', { count: view.unread })} `}{!view.assignable && t('provisioning.mailboxNotAssigned')}</p>
      </div>
    </details>
  );
}

function ByIdentifier({ onAdd }: { onAdd: (item: CloudItem) => void }) {
  const { t } = useTranslation();
  const [item, setItem] = useState({ graphId: '', name: '', kind: 'security' as CloudItem['kind'] });
  const graphId = item.graphId.trim();
  return (
    <details>
      <summary className="cursor-pointer text-sm">{t('provisioning.cloudByHand')}</summary>
      <div className="grid items-end gap-2 pt-3 sm:grid-cols-4">
        <Field label={t('provisioning.groupName')} maxLength={200} value={item.name} onChange={(event) => setItem({ ...item, name: event.target.value })} />
        <Field label={t('provisioning.groupId')} maxLength={36} value={item.graphId} onChange={(event) => setItem({ ...item, graphId: event.target.value })} />
        <Select label={t('provisioning.kind')} value={item.kind} onChange={(event) => setItem({ ...item, kind: event.target.value as CloudItem['kind'] })}>
          {GRAPH_KINDS.map((kind) => <option key={kind} value={kind}>{t(`provisioning.kinds.${kind}`)}</option>)}
        </Select>
        <Button variant="secondary" disabled={!item.name.trim() || !/^[0-9a-f-]{36}$/i.test(graphId)} onClick={() => { onAdd({ ...item, name: item.name.trim(), graphId }); setItem({ graphId: '', name: '', kind: 'security' }); }}>{t('provisioning.add')}</Button>
      </div>
    </details>
  );
}

export function NewPage({ me }: { me: Me }) {
  const { t } = useTranslation();
  const config = useConfig();
  return (
    <Page wide title={t('provisioning.title')}>
      <Tabs permissions={me.permissions} current="/provisioning/new" />
      <Problem error={config.error} />
      {config.data && <ModeBanner mode={config.data.mode} />}
      {config.data && !config.data.ready && (
        <Notice tone="error">{t('provisioning.notReady')} {me.permissions.includes('provisioning.manage') ? <Link to="/provisioning/settings" search={{ section: 'directory' } as never} className="font-semibold underline">{t('provisioning.openSettings')}</Link> : t('provisioning.askAdmin')}</Notice>
      )}
      {config.data && <Creator config={config.data} me={me} />}
    </Page>
  );
}
