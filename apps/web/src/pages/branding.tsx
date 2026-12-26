import { api } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

export type ImageKind = 'logo' | 'logoDark' | 'icon' | 'iconDark';
/** `images` says when each picture was set, or 0 when there is none. */
export interface Branding { name: string; locale: string; images: Record<ImageKind, number>; directory: boolean; version: string }

export function useBranding() {
  return useQuery({ queryKey: ['branding'], queryFn: () => api<Branding>('GET', '/api/branding'), staleTime: 5 * 60_000 });
}

export const imageUrl = (branding: Branding, kind: ImageKind) => `/api/branding/images/${kind}?v=${branding.images[kind]}`;

/** The picture for the background it is on. With only one, the other side shows it on the background it was made for. */
function Themed({ branding, light, dark, className }: { branding: Branding; light: ImageKind; dark: ImageKind; className: string }) {
  const { [light]: onLight, [dark]: onDark } = branding.images;
  return (
    <>
      {onLight > 0 && <img src={imageUrl(branding, light)} alt="" className={`object-contain ${className} ${onDark ? 'dark:hidden' : 'rounded dark:bg-white dark:p-1'}`} />}
      {onDark > 0 && <img src={imageUrl(branding, dark)} alt="" className={`object-contain ${className} ${onLight ? 'hidden dark:block' : 'rounded bg-slate-900 p-1 dark:bg-transparent'}`} />}
    </>
  );
}

export function Logo({ branding, className = 'h-10' }: { branding: Branding | undefined; className?: string }) {
  return branding ? <Themed branding={branding} light="logo" dark="logoDark" className={`w-auto max-w-full ${className}`} /> : null;
}

/** The square mark beside the name in the menu: the icon, or the logo when there is none. */
export function Mark({ branding }: { branding: Branding | undefined }) {
  if (!branding?.images.icon && !branding?.images.iconDark) return <Logo branding={branding} className="h-9 max-w-24!" />;
  return <Themed branding={branding} light="icon" dark="iconDark" className="h-9 w-9 shrink-0" />;
}

/** Draws a picture inside a box without stretching it, on a colour when one is given. */
function drawInside(image: CanvasImageSource & { width: number; height: number }, width: number, height: number, background?: string): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const scale = Math.min(width / image.width, height / image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  const pen = canvas.getContext('2d')!;
  if (background) { pen.fillStyle = background; pen.fillRect(0, 0, width, height); }
  pen.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return canvas;
}

const LIMIT = 500 * 1024;
const isIcon = (kind: ImageKind) => kind === 'icon' || kind === 'iconDark';

/**
 * What was chosen as a PNG every mail program can show: not larger than it is ever drawn, and the icon always square, with
 * empty room around instead of stretched.
 */
export async function preparePicture(file: File, kind: ImageKind): Promise<File> {
  const image = await createImageBitmap(file);
  for (let size = isIcon(kind) ? 256 : 800; ; size = Math.round(size / 2)) {
    const scale = Math.min(size / image.width, size / image.height, 1);
    const canvas = isIcon(kind) ? drawInside(image, size, size) : drawInside(image, Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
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
    // The tab has the colours of the browser, which the light or dark chosen here does not change.
    const browser = matchMedia('(prefers-color-scheme: dark)');
    let image: HTMLImageElement | undefined;
    const draw = () => {
      if (image) image.onload = null;
      const order: ImageKind[] = browser.matches ? ['iconDark', 'icon', 'logoDark', 'logo'] : ['icon', 'iconDark', 'logo', 'logoDark'];
      const kind = order.find((entry) => branding.images[entry] > 0);
      if (!kind) { link.href = 'data:,'; return; }
      const forDark = kind === 'iconDark' || kind === 'logoDark';
      const picture = new Image();
      // The browser stretches a tab icon that is not square, so it is given one that is; made for the other background, it brings its own.
      picture.onload = () => { link.href = drawInside(picture, 64, 64, forDark === browser.matches ? undefined : forDark ? '#0f172a' : '#ffffff').toDataURL('image/png'); };
      picture.src = imageUrl(branding, kind);
      image = picture;
    };
    draw();
    browser.addEventListener('change', draw);
    return () => { browser.removeEventListener('change', draw); if (image) image.onload = null; };
  }, [branding]);
}
