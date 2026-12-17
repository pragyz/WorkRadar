import type { DerivedItem, ItemOverride, Source } from '../types';
import { ITEMS } from '../data/items';
import { compareRanked, rankAll } from './rank';

export interface DeriveOptions {
  /** Sources that failed to load (hidden from feed, dashboard and search). */
  failedSources?: Source[];
}

/** Mock items + store overrides, ranked and sorted. This is the single list every page reads from. */
export function deriveItems(
  overrides: Record<string, ItemOverride>,
  now: Date,
  opts: DeriveOptions = {},
): DerivedItem[] {
  const merged = ITEMS.map((it) => {
    const o = overrides[it.id];
    return o ? { ...it, status: o.status ?? it.status, ownerId: o.ownerId ?? it.ownerId } : it;
  });
  const failed = opts.failedSources ?? [];
  return rankAll(merged, now)
    .map((r): DerivedItem => {
      const o = overrides[r.id];
      const isSnoozed = !!o?.snoozedUntil && new Date(o.snoozedUntil).getTime() > now.getTime();
      const sourceDown = failed.includes(r.source);
      return {
        ...r,
        isSnoozed,
        sourceDown,
        markedDone: o?.status === 'done',
        isActive: r.status !== 'done' && !isSnoozed && !sourceDown,
        snoozedUntil: isSnoozed ? o?.snoozedUntil : undefined,
        actedAt: o?.actedAt,
      };
    })
    .sort(compareRanked);
}
