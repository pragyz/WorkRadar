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

/** Done work, plus anything merged/done in the last 24h, newest first (items marked done here come first). */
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
