import { api } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

export type ImageKind = 'logo' | 'logoDark' | 'icon';
/** `images` says when each picture was set, or 0 when there is none. */
export interface Branding { /** Where its pictures are. */ path: string; name: string; locale: string; images: Record<ImageKind, number>; directory: boolean; version: string }

export function useBranding() {
  return useQuery({ queryKey: ['branding'], queryFn: () => api<Branding>('GET', '/api/branding'), staleTime: 5 * 60_000 });
}

/** The company of the person who is signed in; `useBranding` is that of the installation, for whoever is not. */
export function useOwnBranding() {
  return useQuery({ queryKey: ['branding', 'own'], queryFn: () => api<Branding>('GET', '/api/branding/own'), staleTime: 5 * 60_000 });
}

export const imageUrl = (branding: Branding, kind: ImageKind) => `${branding.path}/${kind}?v=${branding.images[kind]}`;

/** The logo for the background it is on. With only one, the other side shows it on the background it was made for. */
export function Logo({ branding, className = 'h-10' }: { branding: Branding | undefined; className?: string }) {
  if (!branding) return null;
  const { logo, logoDark } = branding.images;
  const look = `w-auto max-w-full object-contain ${className}`;
  return (
    <>
      {logo > 0 && <img src={imageUrl(branding, 'logo')} alt="" className={`${look} ${logoDark ? 'dark:hidden' : 'rounded dark:bg-white dark:p-1'}`} />}
      {logoDark > 0 && <img src={imageUrl(branding, 'logoDark')} alt="" className={`${look} ${logo ? 'hidden dark:block' : 'rounded bg-slate-900 p-1 dark:bg-transparent'}`} />}
    </>
  );
}

/** The company on top of whatever is printed. Paper is white, so it is the logo for light backgrounds in both themes. */
export function PrintHead({ branding }: { branding: Branding }) {
  return (
    <div className="mb-4 hidden items-center justify-between border-b-2 border-blue-700 pb-3 print:flex">
      {branding.images.logo > 0 && <img src={imageUrl(branding, 'logo')} alt="" className="max-h-12 w-auto max-w-48 object-contain" />}
      <span className="font-semibold">{branding.name}</span>
    </div>
  );
}

/** The square mark beside the name in the menu: the icon, or the logo when there is none. */
export function Mark({ branding }: { branding: Branding | undefined }) {
  const [onDark, setOnDark] = useState('');
  const icon = branding?.images.icon ? imageUrl(branding, 'icon') : '';
  useEffect(() => {
    if (!icon) return;
    const image = new Image();
    image.onload = () => setOnDark(forDark(image, 128).toDataURL('image/png'));
    image.src = icon;
    return () => { image.onload = null; };
  }, [icon]);
  if (!icon) return <Logo branding={branding} className="h-9 max-w-24!" />;
  const look = 'h-9 w-9 shrink-0 rounded object-contain';
  return (
    <>
      <img src={icon} alt="" className={`${look} dark:hidden`} />
      {onDark && <img src={onDark} alt="" className={`${look} hidden dark:block`} />}
    </>
  );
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

/** A picture to be read on a dark background: a dark symbol in white, and anything with colours or a background of its own on white. */
function forDark(image: CanvasImageSource & { width: number; height: number }, size: number): HTMLCanvasElement {
  const canvas = drawInside(image, size, size);
  const pen = canvas.getContext('2d')!;
  const { data } = pen.getImageData(0, 0, size, size);
  let [seen, dark] = [0, 0];
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3]! < 128) continue;
    seen += 1;
    if (Math.max(data[at]!, data[at + 1]!, data[at + 2]!) < 100) dark += 1;
  }
  // A picture that fills its square would turn into a white square.
  if (seen === 0 || dark < seen * 0.98 || seen > size * size * 0.9) return drawInside(image, size, size, '#ffffff');
  pen.globalCompositeOperation = 'source-in';
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, size, size);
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
    // The tab has the colours of the browser, which the light or dark chosen here does not change.
    const browser = matchMedia('(prefers-color-scheme: dark)');
    let image: HTMLImageElement | undefined;
    const draw = () => {
      if (image) image.onload = null;
      const order: ImageKind[] = browser.matches ? ['icon', 'logoDark', 'logo'] : ['icon', 'logo', 'logoDark'];
      const kind = order.find((entry) => branding.images[entry] > 0);
      if (!kind) { link.href = 'data:,'; return; }
      const picture = new Image();
      // The browser stretches a tab icon that is not square, so it is given one that is, to be read on the colour of the tab.
      picture.onload = () => {
        const fits = (kind === 'logoDark') === browser.matches;
        link.href = (fits ? drawInside(picture, 64, 64) : browser.matches ? forDark(picture, 64) : drawInside(picture, 64, 64, '#0f172a')).toDataURL('image/png');
      };
      picture.src = imageUrl(branding, kind);
      image = picture;
    };
    draw();
    browser.addEventListener('change', draw);
    return () => { browser.removeEventListener('change', draw); if (image) image.onload = null; };
  }, [branding]);
}
