import { api } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

export type ImageKind = 'logo' | 'logoDark' | 'icon';
/** `images` says when each picture was set, or 0 when there is none. */
export interface Branding { name: string; locale: string; images: Record<ImageKind, number>; directory: boolean; version: string }

export function useBranding() {
  return useQuery({ queryKey: ['branding'], queryFn: () => api<Branding>('GET', '/api/branding'), staleTime: 5 * 60_000 });
}

export const imageUrl = (branding: Branding, kind: ImageKind) => `/api/branding/images/${kind}?v=${branding.images[kind]}`;

/** The logo for the background it is on. With only one, the dark side shows it on white, where it was made to be read. */
export function Logo({ branding, className = 'h-10' }: { branding: Branding | undefined; className?: string }) {
  if (!branding?.images.logo && !branding?.images.logoDark) return null;
  const { logo, logoDark } = branding.images;
  const look = `w-auto max-w-full object-contain ${className}`;
  return (
    <>
      {logo > 0 && <img src={imageUrl(branding, 'logo')} alt="" className={`${look} ${logoDark ? 'dark:hidden' : 'rounded dark:bg-white dark:p-1'}`} />}
      {logoDark > 0 && <img src={imageUrl(branding, 'logoDark')} alt="" className={`${look} ${logo ? 'hidden dark:block' : 'rounded bg-slate-900 p-1 dark:bg-transparent'}`} />}
    </>
  );
}

/** The square mark beside the name in the menu: the icon, or the logo when there is none. */
export function Mark({ branding }: { branding: Branding | undefined }) {
  if (!branding?.images.icon) return <Logo branding={branding} className="h-9 max-w-24!" />;
  return <img src={imageUrl(branding, 'icon')} alt="" className="h-9 w-9 shrink-0 rounded object-contain" />;
}

/** Draws a picture inside a box without stretching it. */
function drawInside(image: CanvasImageSource & { width: number; height: number }, width: number, height: number): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const scale = Math.min(width / image.width, height / image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  canvas.getContext('2d')!.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return canvas;
}

const LIMIT = 500 * 1024;

/**
 * What was chosen as a PNG every mail program can show: not larger than it is ever drawn, and the icon always square, with
 * empty room around instead of stretched.
 */
export async function preparePicture(file: File, kind: ImageKind): Promise<File> {
  const image = await createImageBitmap(file);
  for (let size = kind === 'icon' ? 256 : 800; ; size = Math.round(size / 2)) {
    const scale = Math.min(size / image.width, size / image.height, 1);
    const canvas = kind === 'icon' ? drawInside(image, size, size) : drawInside(image, Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The picture could not be read');
    if (blob.size <= LIMIT || size < 100) return new File([blob], `${kind}.png`, { type: 'image/png' });
  }
}

/** The page title and the tab icon follow the company. */
export function useBrandingHead() {
  const branding = useBranding().data;
  useEffect(() => {
    if (!branding) return;
    document.title = branding.name || 'Platform';
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
    const kind = (['icon', 'logo', 'logoDark'] as const).find((entry) => branding.images[entry] > 0);
    if (!kind) { link.href = 'data:,'; return; }
    // The browser stretches a tab icon that is not square, so it is given one that is.
    const image = new Image();
    image.onload = () => { link.href = drawInside(image, 64, 64).toDataURL('image/png'); };
    image.src = imageUrl(branding, kind);
    return () => { image.onload = null; };
  }, [branding]);
}
