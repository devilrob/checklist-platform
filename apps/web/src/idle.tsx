import { idlePhase, type IdlePhase } from '@platform/contracts';
import { api, Button } from '@platform/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const KEY = 'platform.activity';
const TICK_MS = 15_000;
const read = () => Number(localStorage.getItem(KEY) ?? Date.now());

/**
 * Warns halfway through the idle time and signs out at the end. The last activity is kept in local storage, so every tab of the
 * same browser agrees. The server is also told now and then, because reading a page sends it nothing.
 */
export function IdleGuard({ minutes }: { minutes: number }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [phase, setPhase] = useState<IdlePhase>('active');

  useEffect(() => {
    localStorage.setItem(KEY, String(Date.now()));
    let marked = 0;
    const mark = () => {
      const now = Date.now();
      // Once the warning shows, only its button counts as being back.
      if (now - marked < 5000 || idlePhase(now, read(), minutes) !== 'active') return;
      marked = now;
      localStorage.setItem(KEY, String(now));
    };
    let pinged = Date.now();
    const tick = () => {
      const now = Date.now();
      const next = idlePhase(now, read(), minutes);
      setPhase(next);
      if (next === 'expired') {
        void api('POST', '/api/auth/logout').catch(() => undefined).finally(() => void queries.resetQueries());
      } else if (next === 'active' && now - pinged > (minutes * 60_000) / 4) {
        pinged = now;
        void api('GET', '/api/auth/me').catch(() => undefined);
      }
    };
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    for (const name of events) window.addEventListener(name, mark, { passive: true });
    const timer = setInterval(tick, TICK_MS);
    return () => {
      for (const name of events) window.removeEventListener(name, mark);
      clearInterval(timer);
    };
  }, [minutes, queries]);

  if (phase !== 'warning') return null;
  const stay = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setPhase('active');
    void api('GET', '/api/auth/me').catch(() => undefined);
  };
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="idle-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-w-sm space-y-3 rounded-lg bg-white p-4 shadow-lg dark:bg-slate-900">
        <h2 id="idle-title" className="font-semibold">{t('idle.title')}</h2>
        <p className="text-sm">{t('idle.body', { minutes: Math.round(minutes / 2) })}</p>
        <Button autoFocus onClick={stay}>{t('idle.stay')}</Button>
      </div>
    </div>
  );
}
