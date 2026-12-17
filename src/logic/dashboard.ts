import type { DerivedItem, Person } from '../types';
import { formatDuration } from '../data/clock';
import { person } from '../data/people';

const DAY = 86_400_000;

export const needsAttention = (items: DerivedItem[]) => items.filter((i) => i.isActive && i.priority === 'urgent');

/** Active Today items that wait on the manager, ask her a question, or are due today. */
export function topWorkToday(items: DerivedItem[]) {
  return items
    .filter((i) => {
      if (!i.isActive || i.priority !== 'today') return false;
      const s = i.signals;
      return !!s.waitingOnManager || (!!s.mentionsManager && !!s.asksQuestion) || !!s.dueAt;
    })
    .sort((a, b) => b.score - a.score);
}

export interface BlockedPerson {
  person: Person;
  item: DerivedItem;
  reason: string;
  since: string;
  duration: string;
}

/** One row per person who owns at least one active blocked item (the longest-blocked item). */
export function blockedPeople(items: DerivedItem[], now: Date): BlockedPerson[] {
  const byOwner = new Map<string, DerivedItem>();
  for (const i of items) {
    if (!i.isActive || !(i.signals.blocked || i.status === 'blocked')) continue;
    const since = (x: DerivedItem) => new Date(x.signals.blockedSince ?? x.updatedAt).getTime();
    const cur = byOwner.get(i.ownerId);
    if (!cur || since(i) < since(cur)) byOwner.set(i.ownerId, i);
  }
  return [...byOwner.values()]
    .map((item) => {
      const since = item.signals.blockedSince ?? item.updatedAt;
      return {
        person: person(item.ownerId),
        item,
        reason: item.signals.blockedReason ?? 'Blocked',
        since,
        duration: formatDuration(since, now),
      };
    })
    .sort((a, b) => new Date(a.since).getTime() - new Date(b.since).getTime());
}

/**
 * Done work, plus anything merged/done in the last 24h, newest first (items you cleared here come first).
 * Items cleared in WorkRadar are still open in the source tool, so the tile labels them as yours
 * ("You cleared") rather than as the owner's finished work.
 */
export function whatHappened(items: DerivedItem[], now: Date) {
  const stamp = (i: DerivedItem) => new Date(i.actedAt ?? i.updatedAt).getTime();
  return items
    .filter(
      (i) =>
        !i.sourceDown &&
        (i.status === 'done' ||
          (now.getTime() - new Date(i.updatedAt).getTime() <= DAY && /merged|done/i.test(i.sourceStatus))),
    )
    .sort((a, b) => stamp(b) - stamp(a));
}

export function headline(urgent: number, blocked: number) {
  if (urgent > 0) {
    return {
      before: `${urgent} urgent item${urgent === 1 ? '' : 's'} and ${blocked} blocked ${blocked === 1 ? 'person needs' : 'people need'} you before your 10:00 standup. `,
      link: 'Start with the urgent items',
      after: '.',
    };
  }
  if (blocked > 0) {
    return { before: `Nothing urgent. ${blocked} ${blocked === 1 ? 'person is' : 'people are'} blocked.`, link: '', after: '' };
  }
  return { before: 'All clear. Nothing needs you right now.', link: '', after: '' };
}

export type AgeKey = 'fresh' | 'mid' | 'stale';
export const AGE_KEYS: AgeKey[] = ['fresh', 'mid', 'stale'];
export const AGE_LABEL: Record<AgeKey, string> = { fresh: 'Under 1 day', mid: '1 to 3 days', stale: 'Over 3 days' };

/** How long since the last update: under 1 day, 1 to 3 days, over 3 days. */
export function ageBucket(i: DerivedItem, now: Date): AgeKey {
  const d = (now.getTime() - new Date(i.updatedAt).getTime()) / DAY;
  return d < 1 ? 'fresh' : d <= 3 ? 'mid' : 'stale';
}

export interface Glance {
  total: number;
  byPriority: { key: 'urgent' | 'today' | 'fyi'; label: string; count: number }[];
  /** One entry per person with active blocked items, most first. */
  blocked: { personId: string; name: string; count: number }[];
  /** Items finished per day, oldest first, ending today. */
  week: { label: string; count: number; today: boolean; day: string }[];
  /** Open items waiting on the manager, longest wait first. */
  waiting: { id: string; ref: string; title: string; ownerId: string; since: string; hours: number }[];
  doneToday: number;
  /** Done today plus everything still open. */
  totalToday: number;
  /** Open items by days since the last update. */
  ageing: { key: AgeKey; label: string; count: number }[];
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Numbers for the dashboard charts. Open means not done, not snoozed and not from a failed source. */
export function glance(items: DerivedItem[], now: Date): Glance {
  const active = items.filter((i) => i.isActive);
  const p = (key: 'urgent' | 'today' | 'fyi', label: string) => ({ key, label, count: active.filter((i) => i.priority === key).length });

  const counts = new Map<string, number>();
  for (const i of active) if (i.signals.blocked || i.status === 'blocked') counts.set(i.ownerId, (counts.get(i.ownerId) ?? 0) + 1);
  const blocked = [...counts.entries()]
    .map(([personId, count]) => ({ personId, name: person(personId).name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const doneStamps = items
    .filter((i) => i.status === 'done' && !i.sourceDown)
    .map((i) => startOfDay(new Date(i.markedDone && i.actedAt ? i.actedAt : i.updatedAt)));
  const today0 = startOfDay(now);
  const week = Array.from({ length: 7 }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - k));
    return { label: DAYS[d.getDay()], day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, count: doneStamps.filter((t) => t === d.getTime()).length, today: k === 6 };
  });
  const doneToday = doneStamps.filter((t) => t === today0).length;

  return {
    total: active.length,
    byPriority: [p('urgent', 'Urgent'), p('today', 'Today'), p('fyi', 'FYI')],
    blocked,
    waiting: active
      .filter((i) => i.signals.waitingOnManager)
      .map((i) => {
        const since = i.signals.blockedSince ?? i.updatedAt;
        return { id: i.id, ref: i.ref, title: i.title, ownerId: i.ownerId, since, hours: Math.max(0, (now.getTime() - new Date(since).getTime()) / 3_600_000) };
      })
      .sort((a, b) => b.hours - a.hours),
    week,
    doneToday,
    totalToday: doneToday + active.length,
    ageing: AGE_KEYS.map((key) => ({ key, label: AGE_LABEL[key], count: active.filter((i) => ageBucket(i, now) === key).length })),
  };
}
