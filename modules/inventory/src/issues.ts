import { type Asset, type Issue, ISSUES } from './model.js';

export function issuesOf(asset: Asset): Issue[] {
  return ISSUES.filter((issue) => {
    if (issue === 'missing') return asset.missing.length > 0;
    if (issue === 'stale') return asset.staleIn.length > 0;
    if (issue === 'osConflict') return asset.osConflict;
    if (issue === 'noIp') return asset.ipValidation === 'Missing' && asset.addressed && asset.assetClass !== 'unknown';
    return asset.assetClass === 'unknown';
  });
}
