import { api, Button, Card, Notice, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type DevicePage, type Origin, ORIGINS } from '../register.js';
import { Refused } from './register-common.js';

const K = 'inventory.register.origin';

/** Whether the inventory is worked out from the systems, as always, or is the devices registered here. */
export function OriginChoice() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const current = useQuery({ queryKey: ['inventory', 'origin'], queryFn: () => api<{ origin: Origin }>('GET', '/api/inventory/origin') });
  const devices = useQuery({ queryKey: ['inventory', 'devices', 'count'], queryFn: () => api<DevicePage>('GET', '/api/inventory/devices') });
  const [wanted, setWanted] = useState<Origin | null>(null);
  const chosen = wanted ?? current.data?.origin;
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/inventory/origin', { origin: chosen }),
    onSuccess: async () => { await queries.invalidateQueries({ queryKey: ['inventory'] }); setWanted(null); toast('success', t('inventory.saved')); },
  });
  const count = devices.data?.registered ?? 0;
  return (
    <Card title={t(`${K}.title`)}>
      <p className="text-sm">{t(`${K}.help`)}</p>
      <Refused error={current.error ?? devices.error ?? save.error} />
      {chosen && devices.data && (
        <>
          <fieldset disabled={save.isPending} className="space-y-3">
            <legend className="sr-only">{t(`${K}.title`)}</legend>
            {ORIGINS.map((origin) => (
              <label key={origin} className="flex items-start gap-3">
                <input type="radio" name="inventory-origin" className="mt-1" checked={chosen === origin} disabled={origin === 'register' && !count && chosen !== 'register'} onChange={() => setWanted(origin)} />
                <span>{t(`${K}.${origin}`)}<span className="block text-sm opacity-80">{t(`${K}.${origin}Help`)}</span></span>
              </label>
            ))}
          </fieldset>
          {count ? <p className="text-sm">{t(`${K}.registered`, { count })}</p> : <Notice tone="info">{t(`${K}.none`)}</Notice>}
          <Button busy={save.isPending} disabled={chosen === current.data?.origin} onClick={() => save.mutate()}>{t(`${K}.save`)}</Button>
        </>
      )}
    </Card>
  );
}
