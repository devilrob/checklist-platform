import { api } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

export interface Branding { name: string; hasLogo: boolean; logoVersion: number; directory: boolean; version: string }

export function useBranding() {
  return useQuery({ queryKey: ['branding'], queryFn: () => api<Branding>('GET', '/api/branding'), staleTime: 5 * 60_000 });
}

export const logoUrl = (branding: Branding) => `/api/branding/logo?v=${branding.logoVersion}`;

export function Logo({ branding, className = 'h-10 w-auto' }: { branding: Branding | undefined; className?: string }) {
  if (!branding?.hasLogo) return null;
  return <img src={logoUrl(branding)} alt="" className={className} />;
}

/** The page title and the tab icon follow the company. */
export function useBrandingHead() {
  const branding = useBranding().data;
  useEffect(() => {
    if (!branding) return;
    document.title = branding.name || 'Platform';
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
    if (branding.hasLogo) link.href = logoUrl(branding);
  }, [branding]);
}
