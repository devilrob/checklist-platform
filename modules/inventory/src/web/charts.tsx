import { useTranslation } from 'react-i18next';
import type { Analytics } from '../analytics.js';
import { BUCKETS, type Bucket } from '../model.js';

/** Each severity has its own colour and its own dash, so the chart reads without colour as well. */
const STYLE: Record<Bucket, { colour: string; dash: string }> = {
  critical: { colour: '#b91c1c', dash: '' }, high: { colour: '#c2410c', dash: '6 3' }, medium: { colour: '#a16207', dash: '2 3' }, low: { colour: '#1d4ed8', dash: '10 3 2 3' },
};

export function Trend({ points }: { points: Analytics['trend'] }) {
  const { t } = useTranslation();
  const width = 640;
  const height = 220;
  const pad = { left: 36, right: 12, top: 12, bottom: 28 };
  const max = Math.max(1, ...points.flatMap((point) => BUCKETS.map((bucket) => point[bucket])));
  const x = (index: number) => pad.left + (points.length <= 1 ? (width - pad.left - pad.right) / 2 : (index / (points.length - 1)) * (width - pad.left - pad.right));
  const y = (value: number) => pad.top + (1 - value / max) * (height - pad.top - pad.bottom);
  return (
    <figure className="space-y-2">
      <svg role="img" aria-labelledby="trend-title" viewBox={`0 0 ${width} ${height}`} className="w-full max-w-3xl">
        <title id="trend-title">{t('inventory.vulns.trendTitle')}</title>
        <line x1={pad.left} x2={width - pad.right} y1={height - pad.bottom} y2={height - pad.bottom} stroke="currentColor" opacity="0.4" />
        <line x1={pad.left} x2={pad.left} y1={pad.top} y2={height - pad.bottom} stroke="currentColor" opacity="0.4" />
        <text x={pad.left - 6} y={pad.top + 4} textAnchor="end" fontSize="11" fill="currentColor">{max}</text>
        <text x={pad.left - 6} y={height - pad.bottom} textAnchor="end" fontSize="11" fill="currentColor">0</text>
        {points.length > 0 && <text x={pad.left} y={height - 8} fontSize="11" fill="currentColor">{points[0]!.date}</text>}
        {points.length > 1 && <text x={width - pad.right} y={height - 8} textAnchor="end" fontSize="11" fill="currentColor">{points.at(-1)!.date}</text>}
        {BUCKETS.map((bucket) => (
          <g key={bucket}>
            <polyline fill="none" stroke={STYLE[bucket].colour} strokeWidth="2" strokeDasharray={STYLE[bucket].dash} points={points.map((point, index) => `${x(index)},${y(point[bucket])}`).join(' ')} />
            {points.map((point, index) => <circle key={point.date} cx={x(index)} cy={y(point[bucket])} r="3" fill={STYLE[bucket].colour}><title>{`${point.date}: ${t(`inventory.vulns.buckets.${bucket}`)} ${point[bucket]}`}</title></circle>)}
          </g>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-4 text-sm">
        {BUCKETS.map((bucket) => (
          <span key={bucket} className="flex items-center gap-1">
            <svg width="28" height="8" aria-hidden="true"><line x1="0" x2="28" y1="4" y2="4" stroke={STYLE[bucket].colour} strokeWidth="2" strokeDasharray={STYLE[bucket].dash} /></svg>
            {t(`inventory.vulns.buckets.${bucket}`)}
          </span>
        ))}
      </figcaption>
      <details>
        <summary>{t('inventory.vulns.asTable')}</summary>
        <table className="text-left text-sm [&_td]:p-2 [&_th]:p-2">
          <thead><tr><th scope="col">{t('inventory.vulns.date')}</th>{BUCKETS.map((bucket) => <th key={bucket} scope="col">{t(`inventory.vulns.buckets.${bucket}`)}</th>)}</tr></thead>
          <tbody>{points.map((point) => <tr key={point.date}><th scope="row" className="font-normal">{point.date}</th>{BUCKETS.map((bucket) => <td key={bucket}>{point[bucket]}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

export function Bars({ title, items }: { title: string; items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <figure className="space-y-1">
      <figcaption className="sr-only">{title}</figcaption>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.label} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-2 text-sm">
            <span>{item.label}</span>
            <svg role="presentation" viewBox="0 0 100 10" preserveAspectRatio="none" className="h-3 w-full"><rect width="100" height="10" fill="currentColor" opacity="0.1" /><rect width={(item.value / max) * 100} height="10" fill="#1d4ed8" /></svg>
            <span className="text-right font-semibold">{item.value}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
